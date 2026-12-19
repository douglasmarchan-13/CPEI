import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import type { RolEmpresa } from '../../common/dominio'
import { anotarAntes, type Sesion } from '../../common/sesion'
import { Empresa, Usuario } from '../../database/entities'
import { AuthService } from '../auth/auth.service'
import { ahoraAlSegundo, generarPassword, hashPassword } from '../auth/passwords'
import type { ActualizarEmpresaDto, ActualizarUsuarioDto, CrearUsuarioDto } from './empresa.dto'
import { mapEmpresa, mapUsuario } from './empresa.mapper'

export interface NuevoUsuario {
  empresaId: string
  nombre: string
  email: string
  rol: RolEmpresa
  /** Vacía = se genera una */
  password?: string
  /** true = tendrá que cambiarla al entrar (contraseña puesta por otra persona) */
  debeCambiarPassword: boolean
  creadoPor: string | null
}

/** ¿Ya hay un usuario con ese correo? (el correo es único en todo el sistema) */
export async function correoOcupado(m: EntityManager, email: string) {
  return m.getRepository(Usuario).createQueryBuilder('u').where('lower(u.email) = lower(:email)', { email: email.trim() }).getExists()
}

/** Da de alta un gerente o vendedor. Lo usan el gerente, el super admin y las invitaciones. */
export async function crearUsuarioEn(m: EntityManager, n: NuevoUsuario) {
  const email = n.email.trim().toLowerCase()
  if (await correoOcupado(m, email)) throw new ConflictException('Ya existe un usuario con ese correo')
  const password = n.password?.trim() ? n.password : generarPassword()
  const repo = m.getRepository(Usuario)
  const usuario = await repo.save(
    repo.create({
      empresaId: n.empresaId,
      nombre: n.nombre.trim(),
      email,
      passwordHash: await hashPassword(password),
      rol: n.rol,
      activo: true,
      debeCambiarPassword: n.debeCambiarPassword,
      passwordActualizadoEn: ahoraAlSegundo(),
      creadoPor: n.creadoPor,
    }),
  )
  return { usuario, password, generada: !n.password?.trim() }
}

@Injectable()
export class EmpresaService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly auth: AuthService,
  ) {}

  async obtener(s: Sesion) {
    return mapEmpresa(await this.db.getRepository(Empresa).findOneByOrFail({ id: s.empresaId }))
  }

  async actualizar(s: Sesion, dto: ActualizarEmpresaDto) {
    const repo = this.db.getRepository(Empresa)
    const e = await repo.findOneByOrFail({ id: s.empresaId })
    anotarAntes(s, { ...mapEmpresa(e) })
    Object.assign(e, limpiar(dto))
    return mapEmpresa(await repo.save(e))
  }

  /* ---------- Usuarios de la empresa (solo gerente) ---------- */

  async usuarios(s: Sesion) {
    const lista = await this.db.getRepository(Usuario).find({ where: { empresaId: s.empresaId }, order: { nombre: 'ASC' } })
    return lista.map(mapUsuario)
  }

  /**
   * Crea un gerente o vendedor en la empresa del gerente.
   * Devuelve la contraseña temporal para que el gerente se la pase; se pide cambiarla al entrar.
   */
  async crearUsuario(s: Sesion, dto: CrearUsuarioDto) {
    const r = await this.db.transaction((m) =>
      crearUsuarioEn(m, { ...dto, empresaId: s.empresaId, debeCambiarPassword: true, creadoPor: s.usuarioId }),
    )
    return { usuario: mapUsuario(r.usuario), password: r.password, generada: r.generada }
  }

  async actualizarUsuario(s: Sesion, id: string, dto: ActualizarUsuarioDto) {
    const repo = this.db.getRepository(Usuario)
    const u = await this.deMiEmpresa(s, id)
    anotarAntes(s, { ...mapUsuario(u) })
    if (u.id === s.usuarioId && (dto.activo === false || (dto.rol && dto.rol !== u.rol))) {
      throw new BadRequestException('No puedes desactivarte ni cambiarte el rol a ti mismo')
    }
    if (dto.nombre !== undefined) u.nombre = dto.nombre.trim()
    if (dto.rol !== undefined) u.rol = dto.rol
    if (dto.activo !== undefined) u.activo = dto.activo
    return mapUsuario(await repo.save(u))
  }

  /** El gerente le pone una contraseña nueva (escrita o generada) a alguien de su empresa */
  async restablecerPassword(s: Sesion, id: string, password?: string) {
    const u = await this.deMiEmpresa(s, id)
    if (u.id === s.usuarioId) throw new BadRequestException('Para cambiar tu propia contraseña usa "Cambiar contraseña"')
    const r = await this.db.transaction((m) => this.auth.restablecerPassword(m, s.usuarioId, u, password))
    return { usuario: mapUsuario({ ...u, debeCambiarPassword: true }), ...r }
  }

  private async deMiEmpresa(s: Sesion, id: string) {
    const u = await this.db.getRepository(Usuario).findOneBy({ id, empresaId: s.empresaId })
    if (!u) throw new NotFoundException('No existe ese usuario')
    return u
  }
}

/** Quita los campos no enviados y recorta espacios */
function limpiar<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  ) as Partial<T>
}
