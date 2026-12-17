import type { EscuelaId, Pedido } from './tipos'

export interface AlumnoCliente {
  nombre: string
  escuela: EscuelaId
  grado: string
}

/** Quien encarga los pedidos (GET /api/clientes) */
export interface Cliente {
  id: string
  nombre: string
  parentesco: string
  /** WhatsApp a 10 dígitos, o vacío */
  tel: string
  alumnos: AlumnoCliente[]
  pedidos: number
  total: number
  saldo: number
  ultimoPedido: string | null
  creadoEn: string
}

export interface PedidoConResumen extends Pedido {
  resumen: { total: number; abonado: number; saldo: number; estado: 'pagado' | 'abonando' | 'sin-abono' }
}

/** GET /api/clientes/:id */
export interface ClienteDetalle extends Cliente {
  lista: PedidoConResumen[]
}
