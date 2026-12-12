import { BadRequestException, GoneException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import { JwtService } from '@nestjs/jwt'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import type { Sesion, TokenPayload } from '../../common/sesion'
import { Empresa, Usuario } from '../../database/entities'
import { CorreoService } from '../correo/correo.module'
import { mapEmpresa, mapUsuario } from '../empresa/empresa.mapper'
import { ahoraAlSegundo, generarPassword, hashPassword, verificarPassword } from './passwords'

/** Minutos que dura vigente un enlace de recuperación */
const MINUTOS_RECUPERACION = 60

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

@Injectable()
export class AuthService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly jwt: JwtService,
    private readonly correo: CorreoService,
  ) {}

  /** Token de sesión del usuario */
  emitirToken(u: Pick<Usuario, 'id' | 'empresaId' | 'rol'>) {
    const payload: TokenPayload = { sub: u.id, emp: u.empresaId, rol: u.rol }
    return this.jwt.signAsync(payload)
  }

  async login(email: string, password: string) {
    const usuario = await this.db
      .getRepository(Usuario)
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.empresa', 'e')
      .where('lower(u.email) = lower(:email)', { email: email.trim() })
      .getOne()

    // Mismo mensaje si no existe, si la contraseña no coincide o si está desactivado
    const valido = usuario ? await verificarPassword(password, usuario.passwordHash) : false
    const empresaActiva = usuario?.rol === 'super_admin' || usuario?.empresa?.activa === true
    if (!usuario || !valido || !usuario.activo || !empresaActiva) {
      throw new UnauthorizedException('Correo o contraseña incorrectos')
    }

    await this.db.getRepository(Usuario).update(usuario.id, { ultimoAcceso: new Date() })
    return {
      token: await this.emitirToken(usuario),
      usuario: mapUsuario(usuario),
      empresa: usuario.empresa ? mapEmpresa(usuario.empresa) : null,
    }
  }

  async yo(s: Sesion) {
    const usuario = await this.db.getRepository(Usuario).findOneByOrFail({ id: s.usuarioId })
    const empresa = usuario.empresaId ? await this.db.getRepository(Empresa).findOneByOrFail({ id: usuario.empresaId }) : null
    return { usuario: mapUsuario(usuario), empresa: empresa ? mapEmpresa(empresa) : null }
  }

  /**
   * El usuario cambia su propia contraseña (también la temporal del primer acceso).
   * Cierra las demás sesiones y devuelve un token nuevo para seguir en esta.
   */
  async cambiarPassword(s: Sesion, actual: string, nueva: string) {
    const repo = this.db.getRepository(Usuario)
    const usuario = await repo.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: s.usuarioId }).getOneOrFail()
    if (!(await verificarPassword(actual, usuario.passwordHash))) throw new BadRequestException('La contraseña actual no es correcta')
    if (actual === nueva) throw new BadRequestException('La contraseña nueva debe ser distinta a la actual')

    const ahora = ahoraAlSegundo()
    await repo.update(usuario.id, { passwordHash: await hashPassword(nueva), debeCambiarPassword: false, passwordActualizadoEn: ahora })
    const actualizado = await repo.findOneByOrFail({ id: usuario.id })
    return { token: await this.emitirToken(actualizado), usuario: mapUsuario(actualizado) }
  }

  /**
   * Un gerente (o el super admin) le pone una contraseña nueva a otro usuario:
   * la escrita a mano o una generada. El usuario tendrá que cambiarla al entrar
   * y se cierran sus sesiones abiertas. Queda en la bitácora password_resets.
   * Quien llama ya comprobó que el autor puede restablecer a este usuario.
   */
  async restablecerPassword(m: EntityManager, autorId: string, usuario: Usuario, manual?: string) {
    if (!usuario.empresaId) throw new BadRequestException('La contraseña del super admin no se restablece desde aquí')
    const password = manual?.trim() ? manual : generarPassword()
    await m.getRepository(Usuario).update(usuario.id, {
      passwordHash: await hashPassword(password),
      debeCambiarPassword: true,
      passwordActualizadoEn: new Date(),
    })
    await m.query(`insert into password_resets (empresa_id, usuario_id, restablecido_por, metodo) values ($1, $2, $3, $4)`, [
      usuario.empresaId,
      usuario.id,
      autorId,
      manual?.trim() ? 'manual' : 'generada',
    ])
    return { password, generada: !manual?.trim() }
  }

  /* ---------- ¿Olvidaste tu contraseña? (por correo) ---------- */

  /**
   * Manda un enlace de un solo uso al correo. Responde igual exista o no la
   * cuenta, para no revelar qué correos están registrados.
   */
  async solicitarRecuperacion(email: string) {
    const usuario = await this.db
      .getRepository(Usuario)
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.empresa', 'e')
      .where('lower(u.email) = lower(:email)', { email: email.trim() })
      .getOne()
    const puede = usuario?.activo && (usuario.rol === 'super_admin' || usuario.empresa?.activa === true)
    if (usuario && puede) {
      const token = randomBytes(32).toString('base64url')
      // Un enlace nuevo invalida los anteriores
      await this.db.query(`update recuperaciones set usada_en = now() where usuario_id = $1 and usada_en is null`, [usuario.id])
      await this.db.query(
        `insert into recuperaciones (usuario_id, token_hash, expira_en) values ($1, $2, now() + make_interval(mins => $3))`,
        [usuario.id, hashToken(token), MINUTOS_RECUPERACION],
      )
      await this.correo.enviar({
        para: usuario.email,
        asunto: 'Restablece tu contraseña de CPEI',
        parrafos: [
          `Hola ${usuario.nombre}, recibimos una solicitud para restablecer tu contraseña.`,
          `El enlace vence en ${MINUTOS_RECUPERACION} minutos y solo se puede usar una vez. Si no lo pediste, ignora este correo.`,
        ],
        boton: { texto: 'Elegir contraseña nueva', url: this.correo.enlace(`/recuperar/${token}`) },
      })
    }
    return { ok: true }
  }

  /** Correo de la cuenta, para mostrarlo en la pantalla de contraseña nueva */
  async verRecuperacion(token: string) {
    const r = await this.recuperacionVigente(this.db.manager, token)
    const u = await this.db.getRepository(Usuario).findOneByOrFail({ id: r.usuario_id })
    return { email: u.email }
  }

  /** Pone la contraseña nueva, cierra las demás sesiones y deja la sesión iniciada */
  async recuperar(token: string, password: string) {
    const usuario = await this.db.transaction(async (m) => {
      const r = await this.recuperacionVigente(m, token, true)
      const repo = m.getRepository(Usuario)
      await repo.update(r.usuario_id, {
        passwordHash: await hashPassword(password),
        debeCambiarPassword: false,
        passwordActualizadoEn: ahoraAlSegundo(),
      })
      await m.query(`update recuperaciones set usada_en = now() where id = $1`, [r.id])
      const u = await repo.findOneOrFail({ where: { id: r.usuario_id }, relations: { empresa: true } })
      if (u.empresaId) {
        await m.query(`insert into password_resets (empresa_id, usuario_id, restablecido_por, metodo) values ($1, $2, $2, 'correo')`, [
          u.empresaId,
          u.id,
        ])
      }
      return u
    })
    return {
      token: await this.emitirToken(usuario),
      usuario: mapUsuario(usuario),
      empresa: usuario.empresa ? mapEmpresa(usuario.empresa) : null,
    }
  }

  private async recuperacionVigente(m: EntityManager, token: string, bloquear = false) {
    const filas: { id: string; usuario_id: string; expira_en: Date; usada_en: Date | null }[] = await m.query(
      `select * from recuperaciones where token_hash = $1${bloquear ? ' for update' : ''}`,
      [hashToken(token)],
    )
    const r = filas[0]
    if (!r) throw new NotFoundException('El enlace no es válido')
    if (r.usada_en) throw new GoneException('Este enlace ya se usó; pide uno nuevo')
    if (new Date(r.expira_en) <= new Date()) throw new GoneException('Este enlace venció; pide uno nuevo')
    return r
  }
}
