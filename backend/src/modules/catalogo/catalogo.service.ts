import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import type { Sesion } from '../../common/sesion'
import { Escuela, Prenda } from '../../database/entities'
import type { ActualizarEscuelaDto, ActualizarPrendaDto, CrearEscuelaDto, CrearPrendaDto } from './catalogo.dto'
import { mapEscuela, mapPrenda } from './catalogo.mapper'

@Injectable()
export class CatalogoService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /* ---------- Búsquedas que usan otros módulos ---------- */

  async escuelaPorClave(m: EntityManager, empresaId: string, clave: string): Promise<Escuela> {
    const e = await m.findOneBy(Escuela, { empresaId, clave })
    if (!e) throw new BadRequestException(`No existe la escuela "${clave}"`)
    return e
  }

  /** Acepta la clave ('polo') o el nombre completo ('Playera polo blanca con escudo') */
  async prendaPorClaveONombre(m: EntityManager, empresaId: string, valor: string): Promise<Prenda> {
    const v = valor.trim()
    const p = await m.findOne(Prenda, {
      where: [
        { empresaId, clave: v },
        { empresaId, nombre: v },
      ],
    })
    if (!p) throw new BadRequestException(`No existe la prenda "${valor}"`)
    return p
  }

  /* ---------- Escuelas ---------- */

  async escuelas(s: Sesion) {
    const lista = await this.db.getRepository(Escuela).find({ where: { empresaId: s.empresaId }, order: { orden: 'ASC', nombre: 'ASC' } })
    return lista.map(mapEscuela)
  }

  async crearEscuela(s: Sesion, dto: CrearEscuelaDto) {
    const repo = this.db.getRepository(Escuela)
    if (await repo.existsBy({ empresaId: s.empresaId, clave: dto.clave }))
      throw new ConflictException(`Ya existe la escuela "${dto.clave}"`)
    const e = repo.create({
      empresaId: s.empresaId,
      clave: dto.clave,
      nombre: dto.nombre.trim(),
      corto: dto.corto.trim(),
      chip: dto.chip?.trim() || 'bg-slate-100 text-slate-800',
      punto: dto.punto?.trim() || 'bg-slate-500',
      orden: dto.orden ?? (await repo.countBy({ empresaId: s.empresaId })) + 1,
      activa: true,
    })
    return mapEscuela(await repo.save(e))
  }

  async actualizarEscuela(s: Sesion, clave: string, dto: ActualizarEscuelaDto) {
    const repo = this.db.getRepository(Escuela)
    const e = await repo.findOneBy({ empresaId: s.empresaId, clave })
    if (!e) throw new NotFoundException(`No existe la escuela "${clave}"`)
    Object.assign(e, sinIndefinidos(dto))
    return mapEscuela(await repo.save(e))
  }

  /* ---------- Prendas ---------- */

  async prendas(s: Sesion) {
    const lista = await this.db.getRepository(Prenda).find({ where: { empresaId: s.empresaId }, order: { nombre: 'ASC' } })
    return lista.map(mapPrenda)
  }

  async crearPrenda(s: Sesion, dto: CrearPrendaDto) {
    const repo = this.db.getRepository(Prenda)
    const nombre = dto.nombre.trim()
    const existe = await repo.findOne({
      where: [
        { empresaId: s.empresaId, clave: dto.clave },
        { empresaId: s.empresaId, nombre },
      ],
    })
    if (existe) throw new ConflictException('Ya existe una prenda con esa clave o ese nombre')
    const p = repo.create({ empresaId: s.empresaId, clave: dto.clave, nombre, aumentoPorTalla: dto.aumentoPorTalla, activa: true })
    return mapPrenda(await repo.save(p))
  }

  async actualizarPrenda(s: Sesion, clave: string, dto: ActualizarPrendaDto) {
    const repo = this.db.getRepository(Prenda)
    const p = await repo.findOneBy({ empresaId: s.empresaId, clave })
    if (!p) throw new NotFoundException(`No existe la prenda "${clave}"`)
    if (dto.nombre && dto.nombre.trim() !== p.nombre) {
      if (await repo.existsBy({ empresaId: s.empresaId, nombre: dto.nombre.trim() }))
        throw new ConflictException('Ya existe una prenda con ese nombre')
    }
    Object.assign(p, sinIndefinidos(dto))
    return mapPrenda(await repo.save(p))
  }
}

function sinIndefinidos<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  ) as Partial<T>
}
