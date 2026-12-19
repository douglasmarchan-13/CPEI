import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { r2 } from '../../common/dominio'
import { leerFecha } from '../../common/fechas'
import type { Sesion } from '../../common/sesion'
import { Compra, CompraRenglon, CuentaPorPagar, InventarioItem } from '../../database/entities'
import { siguienteFolio } from '../../database/folios'
import { InventarioService } from '../inventario/inventario.service'
import { KardexService } from '../inventario/kardex.service'
import { ProveedoresService } from '../proveedores/proveedores.service'
import type { CancelarCompraDto, FiltroComprasDto, NuevaCompraDto } from './compras.dto'
import { mapCompraDetallada } from './compras.mapper'

const RELACIONES = { proveedor: true, cuenta: true, renglones: { item: { escuela: true, prenda: true } } } as const

@Injectable()
export class ComprasService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly kardex: KardexService,
    private readonly inventario: InventarioService,
    private readonly proveedores: ProveedoresService,
  ) {}

  /** Todas las compras, de la más reciente a la más antigua */
  async listar(s: Sesion, f: FiltroComprasDto) {
    const hoy = new Date()
    const lista = await this.db.manager.find(Compra, {
      where: { empresaId: s.empresaId, ...(f.proveedor ? { proveedor: { nombre: f.proveedor } } : {}) },
      relations: RELACIONES,
      order: { fecha: 'DESC', folio: 'DESC' },
    })
    const desde = f.desde ? leerFecha(f.desde, s.zona) : null
    const hasta = f.hasta ? leerFecha(f.hasta, s.zona) : null
    return lista
      .filter((c) => (f.canceladas ?? true) || !c.cancelada)
      .filter((c) => (!desde || c.fecha >= desde) && (!hasta || c.fecha <= hasta))
      .map((c) => mapCompraDetallada(c, hoy, s.zona))
  }

  async obtener(s: Sesion, folio: string) {
    return mapCompraDetallada(await this.cargar(this.db.manager, s.empresaId, folio), new Date(), s.zona)
  }

  /**
   * Registra una compra: la mercancía entra al inventario (kárdex) y se crea
   * la cuenta por pagar en Proveedores (ya pagada si fue de contado).
   */
  async registrar(s: Sesion, dto: NuevaCompraDto) {
    const proveedorNombre = dto.proveedor.trim()
    if (!proveedorNombre) throw new BadRequestException('Indica el proveedor')
    const lineas = dto.lineas
      .map((l) => ({ ...l, cantidad: Math.trunc(l.cantidad), costoUnitario: r2(l.costoUnitario) }))
      .filter((l) => l.cantidad > 0)
    if (!lineas.length) throw new BadRequestException('Agrega al menos una prenda con cantidad')
    if (lineas.some((l) => l.costoUnitario <= 0)) throw new BadRequestException('Todas las prendas necesitan su costo')
    if (dto.pago === 'credito' && !dto.vence) throw new BadRequestException('Indica la fecha límite de pago')

    const fecha = leerFecha(dto.fecha, s.zona)
    const vence = dto.pago === 'credito' && dto.vence ? leerFecha(dto.vence, s.zona) : fecha
    if (vence < fecha) throw new BadRequestException('La fecha límite no puede ser antes de la fecha de compra')

    const folio = await this.db.transaction(async (m) => {
      const ahora = new Date()
      const folio = await siguienteFolio(m, s.empresaId, 'compra')
      const factura = dto.factura.trim() || 'S/N'

      // Items del inventario (se validan todos antes de mover nada)
      const items = new Map<string, InventarioItem>()
      for (const l of lineas) {
        if (!items.has(l.itemId)) items.set(l.itemId, await this.inventario.itemPorClave(m, s.empresaId, l.itemId))
      }

      const proveedor = await this.proveedores.resolver(m, s.empresaId, proveedorNombre, dto.info)
      const renglones = lineas.map((l, orden) => ({ ...l, orden, item: items.get(l.itemId)! }))
      for (const r of renglones) {
        await this.kardex.mover(
          m,
          s,
          r.item.id,
          r.talla,
          'entrada',
          r.cantidad,
          `Compra ${folio} · ${proveedor.nombre}`,
          ahora,
          factura === 'S/N' ? folio : factura,
        )
        await m.update(InventarioItem, r.item.id, { costo: r.costoUnitario })
      }

      const total = r2(renglones.reduce((t, r) => t + r.cantidad * r.costoUnitario, 0))
      const piezas = renglones.reduce((t, r) => t + r.cantidad, 0)
      const prendas = [...new Set(renglones.map((r) => r.item.prenda.nombre))]

      const cuenta = await this.proveedores.agregarCuenta(m, s, {
        proveedor: proveedor.nombre,
        tipo: 'Prendas',
        concepto: `Compra ${folio}: ${piezas} piezas · ${prendas.join(', ')}`,
        factura,
        monto: total,
        compra: fecha,
        vence,
        notas: dto.notas,
      })
      if (dto.pago === 'contado') {
        await this.proveedores.agregarPago(m, s, cuenta, { metodo: 'Efectivo', fecha: ahora, referencia: `Compra de contado ${folio}` })
      }

      const compra = await m.save(
        m.create(Compra, {
          empresaId: s.empresaId,
          folio,
          fecha,
          proveedorId: proveedor.id,
          factura,
          total,
          pago: dto.pago,
          cuentaId: cuenta.id,
          notas: dto.notas?.trim() || null,
          cancelada: null,
          motivoCancelacion: null,
          usuarioId: s.usuarioId,
        }),
      )
      await m.insert(
        CompraRenglon,
        renglones.map((r) => ({
          compraId: compra.id,
          orden: r.orden,
          itemId: r.item.id,
          talla: r.talla,
          cantidad: r.cantidad,
          costoUnitario: r.costoUnitario,
        })),
      )
      return folio
    })
    return this.obtener(s, folio)
  }

  /** Tallas que ya no tienen existencia suficiente para retirar la compra (se vendió parte) */
  async faltantesParaCancelar(s: Sesion, folio: string) {
    const c = await this.cargar(this.db.manager, s.empresaId, folio)
    return { faltantes: await this.faltantes(this.db.manager, c, false) }
  }

  /**
   * Cancela una compra capturada por error: retira la mercancía del inventario
   * y elimina su cuenta por pagar. No se permite si parte de esa mercancía ya se entregó.
   */
  async cancelar(s: Sesion, folio: string, dto: CancelarCompraDto) {
    await this.db.transaction(async (m) => {
      const ahora = new Date()
      const c = await this.cargar(m, s.empresaId, folio, true)
      if (c.cancelada) throw new BadRequestException('La compra ya estaba cancelada')
      const faltan = await this.faltantes(m, c, true)
      if (faltan.length) throw new BadRequestException(`Ya no hay existencia suficiente de: ${faltan.join(', ')}`)

      const motivo = dto.motivo?.trim() ?? ''
      const texto = `Compra ${c.folio} cancelada${motivo ? ` · ${motivo}` : ''}`
      for (const r of [...c.renglones].sort((a, b) => a.orden - b.orden)) {
        await this.kardex.mover(m, s, r.itemId, r.talla, 'ajuste', -r.cantidad, texto, ahora, c.factura)
      }
      const cuentaId = c.cuentaId
      await m.update(Compra, c.id, { cancelada: ahora, motivoCancelacion: motivo || null, cuentaId: null })
      if (cuentaId) await m.delete(CuentaPorPagar, { id: cuentaId })
    })
    return this.obtener(s, folio)
  }

  /* ---------- Internos ---------- */

  private async cargar(m: EntityManager, empresaId: string, folio: string, bloquear = false): Promise<Compra> {
    if (bloquear) {
      const fila = await m
        .createQueryBuilder(Compra, 'c')
        .setLock('pessimistic_write')
        .where('c.empresa_id = :empresaId and c.folio = :folio', { empresaId, folio })
        .getOne()
      if (!fila) throw new NotFoundException(`No existe la compra ${folio}`)
    }
    const c = await m.findOne(Compra, { where: { empresaId, folio }, relations: RELACIONES })
    if (!c) throw new NotFoundException(`No existe la compra ${folio}`)
    return c
  }

  private async faltantes(m: EntityManager, c: Compra, bloquear: boolean): Promise<string[]> {
    const necesita = new Map<string, { cantidad: number; renglon: CompraRenglon }>()
    for (const r of c.renglones) {
      const k = `${r.itemId}|${r.talla}`
      const actual = necesita.get(k)
      necesita.set(k, { cantidad: (actual?.cantidad ?? 0) + r.cantidad, renglon: actual?.renglon ?? r })
    }
    const faltan: string[] = []
    for (const { cantidad, renglon: r } of necesita.values()) {
      if ((await this.kardex.existencia(m, r.itemId, r.talla, bloquear)) < cantidad) faltan.push(`${r.item.prenda.nombre} T${r.talla}`)
    }
    return faltan
  }
}
