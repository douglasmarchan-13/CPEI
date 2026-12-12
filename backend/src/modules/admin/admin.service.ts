import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { ZONA_PREDETERMINADA } from '../../common/fechas'
import type { Sesion } from '../../common/sesion'
import { Empresa, Prenda, Usuario } from '../../database/entities'
import { AuthService } from '../auth/auth.service'
import { mapEmpresa, mapUsuario } from '../empresa/empresa.mapper'
import { crearUsuarioEn } from '../empresa/empresa.service'
import { CorreoService } from '../correo/correo.module'
import { crearInvitacionEn, enviarInvitacion } from '../invitaciones/invitaciones.service'
import type { ActualizarEmpresaAdminDto, CrearEmpresaDto, GerenteInicialDto } from './admin.dto'

/** Prendas típicas de una tienda de uniformes (la empresa puede cambiarlas después) */
const PRENDAS_BASE = [
  { clave: 'polo', nombre: 'Playera polo blanca con escudo', aumentoPorTalla: 10 },
  { clave: 'sueter', nombre: 'Suéter tejido azul marino', aumentoPorTalla: 20 },
  { clave: 'falda', nombre: 'Falda escolar tableada', aumentoPorTalla: 15 },
  { clave: 'pantalon-azul', nombre: 'Pantalón de vestir azul marino', aumentoPorTalla: 15 },
  { clave: 'pantalon-gris', nombre: 'Pantalón de vestir gris', aumentoPorTalla: 15 },
  { clave: 'pants', nombre: 'Pants deportivo', aumentoPorTalla: 15 },
]

interface FilaResumen {
  empresa_id: string
  usuarios: number
  vendedores: number
  pedidos: number
}

/** Panel del super admin: empresas y sus gerentes. Nunca toca la operación de ventas. */
@Injectable()
export class AdminService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly auth: AuthService,
    private readonly correo: CorreoService,
  ) {}

  async empresas() {
    const [empresas, gerentes, resumen] = await Promise.all([
      this.db.getRepository(Empresa).find({ order: { nombre: 'ASC' } }),
      this.db.getRepository(Usuario).find({ where: { rol: 'gerente' }, order: { nombre: 'ASC' } }),
      this.db.query(
        `select e.id as empresa_id,
                (select count(*) from usuarios u where u.empresa_id = e.id)::int as usuarios,
                (select count(*) from usuarios u where u.empresa_id = e.id and u.rol = 'vendedor')::int as vendedores,
                (select count(*) from pedidos p where p.empresa_id = e.id)::int as pedidos
           from empresas e`,
      ) as Promise<FilaResumen[]>,
    ])
    const porEmpresa = new Map(resumen.map((r) => [r.empresa_id, r]))
    return empresas.map((e) => ({
      ...mapEmpresa(e),
      activa: e.activa,
      creadoEn: e.creadoEn,
      usuarios: porEmpresa.get(e.id)?.usuarios ?? 0,
      vendedores: porEmpresa.get(e.id)?.vendedores ?? 0,
      pedidos: porEmpresa.get(e.id)?.pedidos ?? 0,
      gerentes: gerentes.filter((g) => g.empresaId === e.id).map(mapUsuario),
    }))
  }

  /**
   * Crea la empresa y su gerente inicial:
   * - modo clave: el gerente queda creado con contraseña temporal que debe cambiar al entrar;
   * - modo correo: se le manda una invitación y él elige su nombre y contraseña.
   */
  async crearEmpresa(s: Sesion, dto: CrearEmpresaDto) {
    const r = await this.db.transaction(async (m) => {
      const repo = m.getRepository(Empresa)
      const empresa = await repo.save(
        repo.create({
          nombre: dto.nombre.trim(),
          direccion: dto.direccion?.trim() ?? '',
          telefono: dto.telefono?.trim() ?? '',
          rfc: dto.rfc?.trim() ?? '',
          zonaHoraria: dto.zonaHoraria ?? ZONA_PREDETERMINADA,
          activa: true,
        }),
      )
      if (dto.prendasBase !== false) {
        await m.getRepository(Prenda).insert(PRENDAS_BASE.map((p) => ({ ...p, empresaId: empresa.id, activa: true })))
      }
      const alta = await this.altaGerente(m, s, empresa.id, dto.gerente)
      return { empresa, alta }
    })
    return { empresa: { ...mapEmpresa(r.empresa), activa: true }, ...(await this.terminarAlta(s, r.empresa.nombre, r.alta)) }
  }

  /** Dentro de la transacción: crea el usuario (clave) o la invitación (correo) */
  private async altaGerente(m: EntityManager, s: Sesion, empresaId: string, dto: GerenteInicialDto) {
    if (dto.modo === 'correo') {
      return {
        modo: 'correo' as const,
        inv: await crearInvitacionEn(m, { empresaId, email: dto.email, rol: 'gerente', invitadoPor: s.usuarioId }),
      }
    }
    if (!dto.nombre?.trim()) throw new BadRequestException('Escribe el nombre del gerente')
    const g = await crearUsuarioEn(m, {
      nombre: dto.nombre,
      email: dto.email,
      password: dto.password,
      empresaId,
      rol: 'gerente',
      debeCambiarPassword: true,
      creadoPor: s.usuarioId,
    })
    return { modo: 'clave' as const, g }
  }

  /** Después de la transacción: manda el correo de invitación si hace falta */
  private async terminarAlta(s: Sesion, empresa: string, alta: Awaited<ReturnType<AdminService['altaGerente']>>) {
    if (alta.modo === 'clave') {
      return { modo: alta.modo, gerente: mapUsuario(alta.g.usuario), password: alta.g.password, generada: alta.g.generada }
    }
    const correoEnviado = await enviarInvitacion(this.correo, { ...alta.inv, empresa, invitadoPor: s.nombre })
    return { modo: alta.modo, invitacion: { email: alta.inv.email }, token: alta.inv.token, correoEnviado }
  }

  async actualizarEmpresa(id: string, dto: ActualizarEmpresaAdminDto) {
    const repo = this.db.getRepository(Empresa)
    const e = await repo.findOneBy({ id })
    if (!e) throw new NotFoundException('No existe esa empresa')
    for (const [k, v] of Object.entries(dto)) if (v !== undefined) Object.assign(e, { [k]: typeof v === 'string' ? v.trim() : v })
    const guardada = await repo.save(e)
    return { ...mapEmpresa(guardada), activa: guardada.activa }
  }

  /** Otro gerente para una empresa que ya existe */
  async agregarGerente(s: Sesion, empresaId: string, dto: GerenteInicialDto) {
    const empresa = await this.db.getRepository(Empresa).findOneBy({ id: empresaId })
    if (!empresa) throw new NotFoundException('No existe esa empresa')
    const alta = await this.db.transaction((m) => this.altaGerente(m, s, empresaId, dto))
    return this.terminarAlta(s, empresa.nombre, alta)
  }

  /** Si un gerente olvida su contraseña, el super admin le pone una nueva */
  async restablecerPassword(s: Sesion, usuarioId: string, password?: string) {
    const u = await this.db.getRepository(Usuario).findOneBy({ id: usuarioId })
    if (!u) throw new NotFoundException('No existe ese usuario')
    if (u.rol === 'super_admin') throw new BadRequestException('Para cambiar tu contraseña usa "Cambiar contraseña"')
    const r = await this.db.transaction((m) => this.auth.restablecerPassword(m, s.usuarioId, u, password))
    return { usuario: mapUsuario({ ...u, debeCambiarPassword: true }), ...r }
  }

  /** Activar o desactivar a un gerente */
  async activarUsuario(usuarioId: string, activo: boolean) {
    const repo = this.db.getRepository(Usuario)
    const u = await repo.findOneBy({ id: usuarioId })
    if (!u || u.rol === 'super_admin') throw new NotFoundException('No existe ese usuario')
    u.activo = activo
    return mapUsuario(await repo.save(u))
  }
}
