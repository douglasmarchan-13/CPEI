import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { POCAS_PIEZAS, stockVacio, TALLAS, type Talla } from '../../common/dominio'
import { anotarAntes, type Sesion } from '../../common/sesion'
import { Existencia, InventarioItem, Movimiento } from '../../database/entities'
import { siguienteFolio } from '../../database/folios'
import { CatalogoService } from '../catalogo/catalogo.service'
import type { ActualizarItemDto, AjusteDto, CrearItemDto, FiltroMovimientosDto } from './inventario.dto'
import { mapItemDetallado, mapMovimiento, type Reservas } from './inventario.mapper'
import { KardexService } from './kardex.service'

const RELACIONES = { escuela: true, prenda: true, existencias: true } as const

@Injectable()
export class InventarioService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly kardex: KardexService,
    private readonly catalogo: CatalogoService,
  ) {}

  /* ---------- Búsquedas que usan otros módulos ---------- */

  async itemPorClave(m: EntityManager, empresaId: string, clave: string): Promise<InventarioItem> {
    const it = await m.findOne(InventarioItem, { where: { empresaId, clave }, relations: RELACIONES })
    if (!it) throw new NotFoundException(`No existe la prenda ${clave} en el inventario`)
    return it
  }

  /** Todos los items de la empresa, con escuela, prenda y existencias */
  itemsDeEmpresa(m: EntityManager, empresaId: string): Promise<InventarioItem[]> {
    return m.find(InventarioItem, {
      where: { empresaId },
      relations: RELACIONES,
      order: { clave: 'ASC' },
    })
  }

  /** Apartadas y en taller por item y talla (de todos los pedidos con piezas pendientes) */
  async reservas(m: EntityManager, empresaId: string): Promise<Map<string, Reservas>> {
    const filas: { item_id: string; talla: Talla; listas: number; taller: number }[] = await m.query(
      `select pi.item_id, pi.talla,
              sum(greatest(0, (pi.cantidad - pi.entregadas) - least(pi.en_taller, pi.cantidad - pi.entregadas)))::int as listas,
              sum(least(pi.en_taller, pi.cantidad - pi.entregadas))::int as taller
         from pedido_items pi
         join pedidos p on p.id = pi.pedido_id
        where p.empresa_id = $1 and p.cancelado_en is null and pi.item_id is not null and pi.entregadas < pi.cantidad
        group by pi.item_id, pi.talla`,
      [empresaId],
    )
    const mapa = new Map<string, Reservas>()
    for (const f of filas) {
      const r = mapa.get(f.item_id) ?? { apartadas: stockVacio(), enTaller: stockVacio() }
      r.apartadas[f.talla] = f.listas
      r.enTaller[f.talla] = f.taller
      mapa.set(f.item_id, r)
    }
    return mapa
  }

  /* ---------- Consultas ---------- */

  async listar(s: Sesion, escuela?: string, incluirInactivos = false) {
    const m = this.db.manager
    const items = (await this.itemsDeEmpresa(m, s.empresaId)).filter(
      (i) => (incluirInactivos || i.activo) && (!escuela || i.escuela.clave === escuela),
    )
    const reservas = await this.reservas(m, s.empresaId)
    const minimo = await this.minimoTienda(m, s.empresaId)
    const vacio = (): Reservas => ({ apartadas: stockVacio(), enTaller: stockVacio() })
    return items
      .sort((a, b) => a.escuela.orden - b.escuela.orden || a.clave.localeCompare(b.clave))
      .map((i) => mapItemDetallado(i, reservas.get(i.id) ?? vacio(), minimo))
  }

  async obtener(s: Sesion, clave: string) {
    const m = this.db.manager
    const item = await this.itemPorClave(m, s.empresaId, clave)
    const r = (await this.reservas(m, s.empresaId)).get(item.id) ?? { apartadas: stockVacio(), enTaller: stockVacio() }
    return mapItemDetallado(item, r, await this.minimoTienda(m, s.empresaId))
  }

  /** Con cuántas piezas libres se avisa "por resurtir" (configurable en Mi tienda) */
  async minimoTienda(m: EntityManager, empresaId: string): Promise<number> {
    const filas: { minimo: number }[] = await m.query('select minimo_existencias as minimo from empresas where id = $1', [empresaId])
    return filas[0]?.minimo ?? POCAS_PIEZAS
  }

  /** Kárdex de una prenda, del movimiento más reciente al más antiguo */
  async kardexDe(s: Sesion, clave: string, f: FiltroMovimientosDto) {
    const item = await this.itemPorClave(this.db.manager, s.empresaId, clave)
    const lista = await this.consultaMovimientos(s.empresaId, f).andWhere('mv.item_id = :item', { item: item.id }).getMany()
    return lista.map((mv) => mapMovimiento(mv, item.clave))
  }

  /** Movimientos de toda la tienda, del más reciente al más antiguo */
  async movimientos(s: Sesion, f: FiltroMovimientosDto) {
    const lista = await this.consultaMovimientos(s.empresaId, f).getMany()
    return lista.map((mv) => mapMovimiento(mv, mv.item!.clave))
  }

  private consultaMovimientos(empresaId: string, f: FiltroMovimientosDto) {
    const q = this.db
      .getRepository(Movimiento)
      .createQueryBuilder('mv')
      .innerJoinAndSelect('mv.item', 'it')
      .where('mv.empresa_id = :empresaId', { empresaId })
      .orderBy('mv.fecha', 'DESC')
      .addOrderBy('mv.secuencia', 'DESC')
      .take(f.limite ?? 500)
    if (f.desde) q.andWhere('mv.fecha >= :desde', { desde: new Date(f.desde) })
    if (f.hasta) q.andWhere('mv.fecha <= :hasta', { hasta: new Date(f.hasta) })
    if (f.tipo) q.andWhere('mv.tipo = :tipo', { tipo: f.tipo })
    if (f.talla) q.andWhere('mv.talla = :talla', { talla: f.talla })
    return q
  }

  /* ---------- Cambios ---------- */

  /** Da de alta una prenda para una escuela, con su existencia inicial */
  async crear(s: Sesion, dto: CrearItemDto) {
    const clave = await this.db.transaction(async (m) => {
      const escuela = await this.catalogo.escuelaPorClave(m, s.empresaId, dto.escuela)
      const prenda = await this.catalogo.prendaPorClaveONombre(m, s.empresaId, dto.prenda)
      if (await m.existsBy(InventarioItem, { escuelaId: escuela.id, prendaId: prenda.id })) {
        throw new ConflictException(`${prenda.nombre} ya está en el inventario de ${escuela.corto}`)
      }
      const item = await m.save(
        m.create(InventarioItem, {
          empresaId: s.empresaId,
          clave: await siguienteFolio(m, s.empresaId, 'item'),
          escuelaId: escuela.id,
          prendaId: prenda.id,
          precio: dto.precio,
          costo: dto.costo ?? null,
          activo: true,
        }),
      )
      await m.insert(
        Existencia,
        TALLAS.map((talla) => ({ itemId: item.id, talla, existencia: 0 })),
      )
      const ahora = new Date()
      for (const t of TALLAS) {
        const n = dto.stock?.[t] ?? 0
        if (n > 0) await this.kardex.mover(m, s, item.id, t, 'entrada', n, 'Inventario inicial', ahora)
      }
      return item.clave
    })
    return this.obtener(s, clave)
  }

  async actualizar(s: Sesion, clave: string, dto: ActualizarItemDto) {
    const repo = this.db.getRepository(InventarioItem)
    const item = await repo.findOneBy({ empresaId: s.empresaId, clave })
    if (!item) throw new NotFoundException(`No existe la prenda ${clave} en el inventario`)
    anotarAntes(s, { precio: item.precio, costo: item.costo, activo: item.activo, minimo: item.minimo })
    if (dto.precio !== undefined) item.precio = dto.precio
    if (dto.costo !== undefined) item.costo = dto.costo
    if (dto.activo !== undefined) item.activo = dto.activo
    if (dto.minimo !== undefined) item.minimo = dto.minimo
    await repo.save(item)
    return this.obtener(s, clave)
  }

  /** Ajuste de inventario: deja cada talla con la existencia contada. Devuelve el cambio neto. */
  async ajustar(s: Sesion, clave: string, dto: AjusteDto) {
    const motivo = dto.motivo.trim()
    if (!motivo) throw new BadRequestException('El ajuste necesita un motivo')
    const neto = await this.db.transaction(async (m) => {
      const item = await this.itemPorClave(m, s.empresaId, clave)
      const ahora = new Date()
      let cambios = 0
      let total = 0
      for (const t of TALLAS) {
        const contado = dto.conteo[t]
        if (contado === undefined || contado === null || contado < 0) continue
        const delta = Math.trunc(contado) - (await this.kardex.existencia(m, item.id, t, true))
        if (delta) {
          total += await this.kardex.mover(m, s, item.id, t, 'ajuste', delta, motivo, ahora)
          cambios++
        }
      }
      if (!cambios) throw new BadRequestException('No hay diferencias que ajustar')
      return total
    })
    return { neto, item: await this.obtener(s, clave) }
  }
}
