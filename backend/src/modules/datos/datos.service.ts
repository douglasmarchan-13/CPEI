import { Injectable } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { In, type DataSource, type EntityManager } from 'typeorm'
import type { Sesion } from '../../common/sesion'
import { stockVacio } from '../../common/dominio'
import { Compra, CuentaPorPagar, Empresa, Escuela, InventarioItem, Movimiento, Pedido, Prenda } from '../../database/entities'
import { verSiguienteFolio } from '../../database/folios'
import { inicioTurnoAbierto } from '../caja/caja.turno'
import { mapEscuela, mapPrenda } from '../catalogo/catalogo.mapper'
import { mapCompra } from '../compras/compras.mapper'
import { mapEmpresa } from '../empresa/empresa.mapper'
import { InventarioService } from '../inventario/inventario.service'
import { mapItem, mapMovimiento, tallasPorResurtir, type Reservas } from '../inventario/inventario.mapper'
import { mapPedido } from '../pedidos/pedidos.mapper'
import { ProveedoresService } from '../proveedores/proveedores.service'
import { mapCuenta } from '../proveedores/proveedores.mapper'

/**
 * Datos de la empresa con la misma forma que `Datos` del frontend
 * (frontend/src/domain/tipos.ts), más el catálogo de la empresa.
 */
@Injectable()
export class DatosService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly inventario: InventarioService,
    private readonly proveedores: ProveedoresService,
  ) {}

  /**
   * @param escuela Clave de la escuela activa (bj, mh…). Si viene, pedidos, inventario,
   *   movimientos y compras son solo de esa escuela (cadena vacía o clave que no existe:
   *   ninguno, solo catálogo y proveedores). Si no viene, todo lo de la empresa.
   *   Proveedores, catálogo y folios siempre son de toda la empresa.
   */
  async todo(s: Sesion, escuela?: string) {
    const e = s.empresaId
    // Todo en una transacción de solo lectura para que la foto sea consistente
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const escuelas = await m.find(Escuela, { where: { empresaId: e }, order: { orden: 'ASC', nombre: 'ASC' } })
      // undefined = todas las escuelas; null = ninguna
      const escuelaId = escuela === undefined ? undefined : (escuelas.find((x) => x.clave === escuela)?.id ?? null)

      const [empresa, prendas, pedidos, cuentas, todosLosItems, compras, proveedores, nextFolio, pendientes, turnoDesde, reservas] =
        await Promise.all([
          m.findOneByOrFail(Empresa, { id: e }),
          m.find(Prenda, { where: { empresaId: e }, order: { nombre: 'ASC' } }),
          escuelaId === null
            ? Promise.resolve([] as Pedido[])
            : m.find(Pedido, {
                where: { empresaId: e, ...(escuelaId ? { escuelaId } : {}) },
                relations: { escuela: true, items: true, abonos: true, entregas: { items: true } },
                order: { folio: 'ASC' },
              }),
          m.find(CuentaPorPagar, { where: { empresaId: e }, relations: { proveedor: true, pagos: true }, order: { folio: 'ASC' } }),
          this.inventario.itemsDeEmpresa(m, e),
          this.compras(m, e, escuelaId),
          this.proveedores.catalogo(m, e),
          verSiguienteFolio(m, e, 'recibo'),
          this.pedidosConSaldo(m, e),
          inicioTurnoAbierto(m, e, s.zona),
          this.inventario.reservas(m, e),
        ])
      const items = escuelaId === null ? [] : escuelaId ? todosLosItems.filter((i) => i.escuelaId === escuelaId) : todosLosItems
      const porResurtir = this.porResurtir(todosLosItems, reservas, empresa.minimoExistencias)
      const movimientos =
        escuelaId === null || (escuelaId && !items.length)
          ? []
          : await m.find(Movimiento, {
              where: { empresaId: e, ...(escuelaId ? { itemId: In(items.map((i) => i.id)) } : {}) },
              relations: { item: true },
              order: { fecha: 'ASC', secuencia: 'ASC' },
            })

      return {
        version: 1 as const,
        nextFolio,
        /** Inicio del turno de caja abierto: lo anterior ya está en un corte cerrado */
        turnoDesde,
        pedidos: pedidos.map(mapPedido),
        proveedores: cuentas.map(mapCuenta),
        inventario: items.map(mapItem),
        movimientos: movimientos.map((mv) => mapMovimiento(mv, mv.item!.clave)),
        compras: compras.map(mapCompra),
        catalogo: {
          tienda: mapEmpresa(empresa),
          escuelas: escuelas.map((x) => ({
            ...mapEscuela(x),
            pedidosConSaldo: pendientes.get(x.id) ?? 0,
            porResurtir: porResurtir.get(x.id) ?? 0,
          })),
          prendas: prendas.map(mapPrenda),
          /** Catálogo de proveedores con su contacto y datos de pago */
          proveedores,
        },
      }
    })
  }

  /** Compras con al menos un renglón de la escuela (undefined = todas, null = ninguna) */
  private async compras(m: EntityManager, empresaId: string, escuelaId: string | null | undefined): Promise<Compra[]> {
    if (escuelaId === null) return []
    let ids: string[] | undefined
    if (escuelaId) {
      const filas: { compra_id: string }[] = await m.query(
        `select distinct r.compra_id
           from compra_renglones r
           join inventario_items i on i.id = r.item_id
          where i.empresa_id = $1 and i.escuela_id = $2`,
        [empresaId, escuelaId],
      )
      ids = filas.map((f) => f.compra_id)
      if (!ids.length) return []
    }
    return m.find(Compra, {
      where: { empresaId, ...(ids ? { id: In(ids) } : {}) },
      relations: { proveedor: true, cuenta: true, renglones: { item: { escuela: true, prenda: true } } },
      order: { folio: 'ASC' },
    })
  }

  /** Cuántas tallas por resurtir tiene cada escuela (solo artículos a la venta) */
  private porResurtir(items: InventarioItem[], reservas: Map<string, Reservas>, minimo: number): Map<string, number> {
    const vacio: Reservas = { apartadas: stockVacio(), enTaller: stockVacio() }
    const n = new Map<string, number>()
    for (const i of items) {
      if (!i.activo || !i.prenda.activa) continue
      n.set(i.escuelaId, (n.get(i.escuelaId) ?? 0) + tallasPorResurtir(i, reservas.get(i.id) ?? vacio, minimo).length)
    }
    return n
  }

  /** Cuántos pedidos con saldo tiene cada escuela (se muestra en el selector de escuela) */
  private async pedidosConSaldo(m: EntityManager, empresaId: string): Promise<Map<string, number>> {
    const filas: { escuela_id: string; n: number }[] = await m.query(
      `select p.escuela_id, count(*)::int as n
         from pedidos p
        where p.empresa_id = $1 and p.cancelado_en is null
          and (select coalesce(sum(i.cantidad * i.precio_unitario), 0) from pedido_items i where i.pedido_id = p.id)
            > (select coalesce(sum(a.monto), 0) from abonos a where a.pedido_id = p.id and a.anulado_en is null)
        group by p.escuela_id`,
      [empresaId],
    )
    return new Map(filas.map((f) => [f.escuela_id, Number(f.n)]))
  }
}
