import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import type { DataSource, EntityManager } from 'typeorm'
import { r2 } from '../../common/dominio'
import { anotarAntes, type Sesion } from '../../common/sesion'
import { Cliente, Pedido } from '../../database/entities'
import { mapPedidoConResumen } from '../pedidos/pedidos.mapper'
import type { ActualizarClienteDto, FiltroClientesDto } from './clientes.dto'

const RELACIONES_PEDIDO = { escuela: true, items: true, abonos: true, entregas: { items: true } } as const

/** Minúsculas y sin acentos, para buscar */
const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

/**
 * Cliente al que se liga un pedido: el que ya tiene ese WhatsApp o uno nuevo.
 * Con `actualizar`, si ya existía se queda con el nombre y parentesco más recientes.
 */
export async function clienteDelPedido(
  m: EntityManager,
  empresaId: string,
  d: { nombre: string; parentesco: string; tel: string },
  actualizar = true,
): Promise<{ id: string }> {
  const filas: { id: string }[] = await m.query(
    `insert into clientes (empresa_id, nombre, parentesco, tel)
     values ($1, $2, $3, $4)
     on conflict (empresa_id, tel) where tel <> '' do update
       set nombre = case when $5 and excluded.nombre <> '' then excluded.nombre else clientes.nombre end,
           parentesco = case when $5 and excluded.parentesco <> '' then excluded.parentesco else clientes.parentesco end
     returning id`,
    [empresaId, d.nombre.trim(), d.parentesco.trim(), d.tel, actualizar],
  )
  return filas[0]
}

type PedidoResumido = ReturnType<typeof mapPedidoConResumen>

/** Alumnos (sin repetir) de los pedidos del cliente, del más reciente al más antiguo */
function alumnosDe(pedidos: PedidoResumido[]) {
  const vistos = new Map<string, { nombre: string; escuela: string; grado: string }>()
  for (const p of [...pedidos].sort((a, b) => b.fecha.getTime() - a.fecha.getTime())) {
    const clave = normalizar(p.alumno.trim())
    if (!vistos.has(clave)) vistos.set(clave, { nombre: p.alumno, escuela: p.escuela, grado: p.grado })
  }
  return [...vistos.values()]
}

function mapCliente(c: Cliente, pedidos: PedidoResumido[]) {
  const ultimo = pedidos.reduce<Date | null>((u, p) => (!u || p.fecha > u ? p.fecha : u), null)
  return {
    id: c.id,
    nombre: c.nombre,
    parentesco: c.parentesco,
    tel: c.tel,
    alumnos: alumnosDe(pedidos),
    pedidos: pedidos.length,
    total: r2(pedidos.reduce((s, p) => s + p.resumen.total, 0)),
    saldo: r2(pedidos.reduce((s, p) => s + p.resumen.saldo, 0)),
    ultimoPedido: ultimo,
    creadoEn: c.creadoEn,
  }
}

@Injectable()
export class ClientesService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Clientes con sus alumnos, número de pedidos y saldo; los de saldo y pedidos recientes primero */
  async listar(s: Sesion, f: FiltroClientesDto) {
    const clientes = await this.db.manager.find(Cliente, {
      where: { empresaId: s.empresaId },
      relations: { pedidos: RELACIONES_PEDIDO },
    })
    const q = f.buscar ? normalizar(f.buscar.trim()) : ''
    const qTel = f.buscar?.replace(/\D/g, '') ?? ''
    return clientes
      .map((c) => mapCliente(c, c.pedidos.map(mapPedidoConResumen)))
      .filter((c) => c.pedidos > 0)
      .filter((c) => {
        if (f.conSaldo && c.saldo <= 0) return false
        if (!q) return true
        if (qTel.length >= 3 && c.tel.includes(qTel)) return true
        return normalizar([c.nombre, ...c.alumnos.map((a) => a.nombre)].join(' ')).includes(q)
      })
      .sort(
        (a, b) =>
          Number(b.saldo > 0) - Number(a.saldo > 0) ||
          (b.ultimoPedido?.getTime() ?? 0) - (a.ultimoPedido?.getTime() ?? 0) ||
          a.nombre.localeCompare(b.nombre),
      )
  }

  /** Cliente con todos sus pedidos (de todas las escuelas) */
  async obtener(s: Sesion, id: string) {
    const c = await this.db.manager.findOne(Cliente, {
      where: { empresaId: s.empresaId, id },
      relations: { pedidos: RELACIONES_PEDIDO },
    })
    if (!c) throw new NotFoundException('No existe ese cliente')
    const pedidos = c.pedidos.map(mapPedidoConResumen).sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
    return { ...mapCliente(c, pedidos), lista: pedidos }
  }

  /** Para llenar el pedido nuevo: el cliente con ese WhatsApp, o null */
  async porTelefono(s: Sesion, tel: string) {
    const c = await this.db.manager.findOne(Cliente, {
      where: { empresaId: s.empresaId, tel },
      relations: { pedidos: RELACIONES_PEDIDO },
    })
    return c ? mapCliente(c, c.pedidos.map(mapPedidoConResumen)) : null
  }

  /** Corrige nombre o parentesco; también en sus pedidos, para que el ticket salga igual */
  async actualizar(s: Sesion, id: string, dto: ActualizarClienteDto) {
    await this.db.transaction(async (m) => {
      const c = await m.findOneBy(Cliente, { empresaId: s.empresaId, id })
      if (!c) throw new NotFoundException('No existe ese cliente')
      anotarAntes(s, { nombre: c.nombre, parentesco: c.parentesco })
      const cambios = {
        ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}),
        ...(dto.parentesco !== undefined ? { parentesco: dto.parentesco.trim() } : {}),
      }
      if (!Object.keys(cambios).length) return
      await m.update(Cliente, { id }, cambios)
      await m.update(
        Pedido,
        { clienteId: id },
        {
          ...(cambios.nombre !== undefined ? { tutor: cambios.nombre } : {}),
          ...(cambios.parentesco !== undefined ? { parentesco: cambios.parentesco } : {}),
        },
      )
    })
    return this.obtener(s, id)
  }
}
