import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { anotarAntes, type Sesion } from '../../common/sesion'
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
    anotarAntes(s, { ...mapEscuela(e) })
    if (dto.activa === false && e.activa) {
      // Dada de baja ya no aparece en el selector: sus pedidos quedarían sin poder atenderse
      const [{ n }]: { n: number }[] = await this.db.query(
        `select count(*)::int as n
           from pedidos p
          where p.empresa_id = $1 and p.escuela_id = $2 and p.cancelado_en is null
            and (exists (select 1 from pedido_items i where i.pedido_id = p.id and i.entregadas < i.cantidad)
                 or (select coalesce(sum(i.cantidad * i.precio_unitario), 0) from pedido_items i where i.pedido_id = p.id)
                    > (select coalesce(sum(a.monto), 0) from abonos a where a.pedido_id = p.id and a.anulado_en is null))`,
        [s.empresaId, e.id],
      )
      if (n > 0)
        throw new ConflictException(
          `${e.corto} tiene ${n} pedido${n === 1 ? '' : 's'} sin entregar o con saldo. Entrégalos, cóbralos o cancélalos antes de darla de baja.`,
        )
    }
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

  /**
   * Al cambiar el nombre, los pedidos con esa prenda también lo toman: la pantalla
   * relaciona los renglones del pedido con el inventario por el nombre.
   */
  async actualizarPrenda(s: Sesion, clave: string, dto: ActualizarPrendaDto) {
    return this.db.transaction(async (m) => {
      const p = await m.findOneBy(Prenda, { empresaId: s.empresaId, clave })
      if (!p) throw new NotFoundException(`No existe la prenda "${clave}"`)
      anotarAntes(s, { ...mapPrenda(p) })
      const nombre = dto.nombre?.trim()
      if (nombre && nombre !== p.nombre) {
        if (await m.existsBy(Prenda, { empresaId: s.empresaId, nombre })) throw new ConflictException('Ya existe una prenda con ese nombre')
        await m.query(
          `update pedido_items pi set prenda = $1
             from inventario_items ii
            where ii.id = pi.item_id and ii.prenda_id = $2 and ii.empresa_id = $3`,
          [nombre, p.id, s.empresaId],
        )
      }
      Object.assign(p, sinIndefinidos(dto))
      return mapPrenda(await m.save(p))
    })
  }
}

function sinIndefinidos<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  ) as Partial<T>
}
