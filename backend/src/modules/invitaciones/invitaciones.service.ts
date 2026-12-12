import { ConflictException, GoneException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { createHash, randomBytes } from 'node:crypto'
import type { DataSource, EntityManager } from 'typeorm'
import type { RolEmpresa } from '../../common/dominio'
import type { Sesion } from '../../common/sesion'
import { Empresa } from '../../database/entities'
import { AuthService } from '../auth/auth.service'
import { mapEmpresa, mapUsuario } from '../empresa/empresa.mapper'
import { correoOcupado, crearUsuarioEn } from '../empresa/empresa.service'
import { CorreoService } from '../correo/correo.module'
import type { AceptarInvitacionDto, CrearInvitacionDto } from './invitaciones.dto'

/** Días que dura vigente una invitación */
export const DIAS_VIGENCIA = 7

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export interface FilaInvitacion {
  id: string
  empresa_id: string
  email: string
  rol: RolEmpresa
  invitado_por: string | null
  invitado_por_nombre?: string | null
  expira_en: Date
  aceptada_en: Date | null
  revocada_en: Date | null
  creado_en: Date
}

type EstadoInvitacion = 'pendiente' | 'aceptada' | 'revocada' | 'vencida'

const estado = (i: FilaInvitacion, ahora = new Date()): EstadoInvitacion =>
  i.aceptada_en ? 'aceptada' : i.revocada_en ? 'revocada' : new Date(i.expira_en) <= ahora ? 'vencida' : 'pendiente'

const mapInvitacion = (i: FilaInvitacion) => ({
  id: i.id,
  email: i.email,
  rol: i.rol,
  estado: estado(i),
  invitadoPor: i.invitado_por_nombre ?? null,
  expiraEn: i.expira_en,
  aceptadaEn: i.aceptada_en,
  creadoEn: i.creado_en,
})

/**
 * Crea una invitación pendiente (gerente o super admin). Si ya había una
 * pendiente para ese correo en la misma empresa, se reemplaza.
 */
export async function crearInvitacionEn(m: EntityManager, n: { empresaId: string; email: string; rol: RolEmpresa; invitadoPor: string }) {
  const email = n.email.trim().toLowerCase()
  if (await correoOcupado(m, email)) throw new ConflictException('Ya existe un usuario con ese correo')
  const otras: { empresa_id: string }[] = await m.query(
    `select empresa_id from invitaciones
      where lower(email) = $1 and aceptada_en is null and revocada_en is null
      for update`,
    [email],
  )
  if (otras.some((o) => o.empresa_id !== n.empresaId)) {
    throw new ConflictException('Ese correo ya tiene una invitación pendiente de otra empresa')
  }
  await m.query(
    `update invitaciones set revocada_en = now()
      where empresa_id = $1 and lower(email) = $2 and aceptada_en is null and revocada_en is null`,
    [n.empresaId, email],
  )
  const token = randomBytes(32).toString('base64url')
  const filas: FilaInvitacion[] = await m.query(
    `insert into invitaciones (empresa_id, email, rol, token_hash, invitado_por, expira_en)
     values ($1, $2, $3, $4, $5, now() + make_interval(days => $6))
     returning *`,
    [n.empresaId, email, n.rol, hashToken(token), n.invitadoPor, DIAS_VIGENCIA],
  )
  return { fila: filas[0], token, email, rol: n.rol }
}

/** Manda el correo con el enlace para activar la cuenta. true = enviado. */
export function enviarInvitacion(
  correo: CorreoService,
  i: { email: string; rol: RolEmpresa; token: string; empresa: string; invitadoPor: string },
) {
  return correo.enviar({
    para: i.email,
    asunto: `Te invitaron a ${i.empresa} en CPEI`,
    parrafos: [
      `${i.invitadoPor} te invitó a unirte a ${i.empresa} como ${i.rol === 'gerente' ? 'gerente' : 'vendedor'}.`,
      `Abre el enlace, escribe tu nombre y elige tu contraseña para activar tu cuenta. El enlace vence en ${DIAS_VIGENCIA} días.`,
    ],
    boton: { texto: 'Activar mi cuenta', url: correo.enlace(`/invitacion/${i.token}`) },
  })
}

@Injectable()
export class InvitacionesService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly auth: AuthService,
    private readonly correo: CorreoService,
  ) {}

  /** Últimas invitaciones de la empresa (vigentes primero) */
  async listar(s: Sesion) {
    const filas: FilaInvitacion[] = await this.db.query(
      `select i.*, u.nombre as invitado_por_nombre
         from invitaciones i left join usuarios u on u.id = i.invitado_por
        where i.empresa_id = $1
        order by (i.aceptada_en is null and i.revocada_en is null and i.expira_en > now()) desc, i.creado_en desc
        limit 100`,
      [s.empresaId],
    )
    return filas.map(mapInvitacion)
  }

  /**
   * Crea la invitación, la manda por correo y devuelve el token UNA sola vez
   * (en la base queda solo su hash) para poder copiar el enlace como respaldo.
   */
  async crear(s: Sesion, dto: CrearInvitacionDto) {
    const r = await this.db.transaction((m) =>
      crearInvitacionEn(m, { empresaId: s.empresaId, email: dto.email, rol: dto.rol, invitadoPor: s.usuarioId }),
    )
    const empresa = await this.db.getRepository(Empresa).findOneByOrFail({ id: s.empresaId })
    const correoEnviado = await enviarInvitacion(this.correo, { ...r, empresa: empresa.nombre, invitadoPor: s.nombre })
    return { invitacion: mapInvitacion({ ...r.fila, invitado_por_nombre: s.nombre }), token: r.token, correoEnviado }
  }

  async revocar(s: Sesion, id: string) {
    // UPDATE … RETURNING con el driver pg devuelve [filas, cantidad]
    const [filas]: [FilaInvitacion[], number] = await this.db.query(
      `update invitaciones set revocada_en = now()
        where id = $1 and empresa_id = $2 and aceptada_en is null and revocada_en is null
        returning *`,
      [id, s.empresaId],
    )
    if (!filas[0]) throw new NotFoundException('No hay una invitación pendiente con ese id')
    return mapInvitacion(filas[0])
  }

  /* ---------- Rutas públicas (quien abre el enlace) ---------- */

  /** Lo que ve quien abre el enlace: correo, rol y empresa (no editables) */
  async ver(token: string) {
    const i = await this.buscarVigente(this.db.manager, token)
    const empresa = await this.db.getRepository(Empresa).findOneByOrFail({ id: i.empresa_id })
    return { email: i.email, rol: i.rol, empresa: empresa.nombre, expiraEn: i.expira_en }
  }

  /** Activa la cuenta con el nombre y la contraseña que eligió, y deja la sesión iniciada */
  async aceptar(token: string, dto: AceptarInvitacionDto) {
    const { usuario, empresa } = await this.db.transaction(async (m) => {
      const i = await this.buscarVigente(m, token, true)
      const empresa = await m.getRepository(Empresa).findOneByOrFail({ id: i.empresa_id })
      if (!empresa.activa) throw new GoneException('La empresa de esta invitación ya no está activa')
      const { usuario } = await crearUsuarioEn(m, {
        empresaId: i.empresa_id,
        nombre: dto.nombre,
        email: i.email,
        rol: i.rol,
        password: dto.password,
        // La contraseña la eligió la propia persona: no hay que cambiarla
        debeCambiarPassword: false,
        creadoPor: i.invitado_por,
      })
      await m.query(`update invitaciones set aceptada_en = now(), usuario_id = $2 where id = $1`, [i.id, usuario.id])
      return { usuario, empresa }
    })
    return { token: await this.auth.emitirToken(usuario), usuario: mapUsuario(usuario), empresa: mapEmpresa(empresa) }
  }

  private async buscarVigente(m: EntityManager, token: string, bloquear = false) {
    const filas: FilaInvitacion[] = await m.query(`select * from invitaciones where token_hash = $1${bloquear ? ' for update' : ''}`, [
      hashToken(token),
    ])
    const i = filas[0]
    if (!i) throw new NotFoundException('El enlace de invitación no es válido')
    const e = estado(i)
    if (e === 'aceptada') throw new GoneException('Esta invitación ya se usó; inicia sesión con tu correo')
    if (e === 'revocada') throw new GoneException('Esta invitación fue cancelada; pide una nueva a tu gerente')
    if (e === 'vencida') throw new GoneException('Esta invitación venció; pide una nueva a tu gerente')
    return i
  }
}
