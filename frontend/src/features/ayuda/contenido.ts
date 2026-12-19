/**
 * Textos de la ayuda de cada módulo. Para cambiar lo que se explica,
 * solo edita este archivo. La clave es la ruta del módulo.
 */
import {
  Ban,
  BookUser,
  Boxes,
  Calculator,
  CircleDollarSign,
  Filter,
  HandCoins,
  History,
  ListChecks,
  PackageCheck,
  PackageMinus,
  PackagePlus,
  Plus,
  Printer,
  ReceiptText,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { IconoWhatsApp } from '../../components/ui'

export interface PasoAyuda {
  icono: ComponentType<{ className?: string }>
  titulo: string
  texto: string
}

export interface AyudaModulo {
  icono: LucideIcon
  titulo: string
  subtitulo: string
  pasos: PasoAyuda[]
  consejo?: string
}

export const AYUDAS: Record<string, AyudaModulo> = {
  '/pedidos': {
    icono: Users,
    titulo: 'Cómo usar Pedidos',
    subtitulo: 'Apartados, abonos y entregas',
    pasos: [
      {
        icono: Search,
        titulo: 'Busca y filtra',
        texto:
          'Ves los pedidos de la escuela activa (arriba, en el encabezado; tócala para cambiarla). Busca por alumno, papá, folio o prenda y filtra por estado: Todos, Saldo, Pagados o Taller.',
      },
      {
        icono: Plus,
        titulo: 'Nuevo pedido',
        texto:
          'Con el botón verde capturas el alumno, eliges prendas y tallas, y registras el anticipo. El pedido queda en la escuela activa. Lo que no hay en tienda se manda al taller.',
      },
      {
        icono: HandCoins,
        titulo: 'Abonar',
        texto: 'Registra cada pago y genera su recibo. Al liquidar te pregunta si el cliente se lleva las prendas.',
      },
      {
        icono: PackageCheck,
        titulo: 'Entregar',
        texto: 'Marca qué prendas se lleva hoy. Te avisa si entregas más de lo que ha pagado.',
      },
      {
        icono: Ban,
        titulo: 'Corregir un error',
        texto:
          'Con "Corregir" anulas un abono mal capturado o cancelas el pedido completo; siempre escribes el motivo y nada se borra. Devuélvele el dinero al cliente. Si el abono ya está en un corte de caja cerrado, solo el gerente puede anularlo y la caja de este turno lo resta como devolución.',
      },
    ],
    consejo:
      'Las prendas apartadas siguen en tienda; solo se descuentan del inventario al entregarlas. Para cancelar un pedido del que ya se llevaron prendas, primero deshaz esas entregas.',
  },
  '/recibo': {
    icono: ReceiptText,
    titulo: 'Cómo usar Recibo',
    subtitulo: 'Comprobantes de pago',
    pasos: [
      {
        icono: ListChecks,
        titulo: 'Elige un recibo',
        texto: 'Abajo aparecen todos los abonos, del más reciente al más antiguo.',
      },
      {
        icono: IconoWhatsApp,
        titulo: 'Envíalo por WhatsApp',
        texto: 'Se arma el mensaje con el saldo y lo que falta por entregar.',
      },
      {
        icono: Printer,
        titulo: 'Imprímelo',
        texto: 'Si el cliente lo quiere en papel, usa el botón Imprimir.',
      },
    ],
  },
  '/proveedores': {
    icono: Truck,
    titulo: 'Cómo usar Proveedores',
    subtitulo: 'Cuentas por pagar',
    pasos: [
      {
        icono: Wallet,
        titulo: 'Revisa lo que debes',
        texto: 'Arriba ves el total por pagar, lo vencido y lo que vence en los próximos 7 días.',
      },
      {
        icono: Filter,
        titulo: 'Filtra',
        texto: 'Pendientes, Pagados o Todos. Las cuentas se ordenan por fecha de vencimiento.',
      },
      {
        icono: CircleDollarSign,
        titulo: 'Marca como pagada',
        texto: 'Desde la tarjeta registras el pago. Si te equivocas, puedes deshacerlo.',
      },
      {
        icono: Plus,
        titulo: 'Nueva cuenta',
        texto: 'Para telas, maquila, bordado y otros insumos que no entran al inventario.',
      },
      {
        icono: BookUser,
        titulo: 'Directorio de proveedores',
        texto:
          'Contacto y datos para transferir de cada proveedor. Solo el gerente agrega proveedores y cambia su CLABE; el sistema revisa que la CLABE esté bien escrita antes de guardarla.',
      },
    ],
    consejo:
      'Aquí ves las cuentas de toda la empresa, de todas las escuelas. Las compras de prendas terminadas se registran en Compras, no aquí.',
  },
  '/inventario': {
    icono: Boxes,
    titulo: 'Cómo usar Inventario',
    subtitulo: 'Existencias por prenda y talla',
    pasos: [
      {
        icono: Boxes,
        titulo: 'Revisa existencias',
        texto: 'Ves el inventario de la escuela activa. Cada tarjeta muestra las piezas por talla. Naranja = pocas piezas, rojo = agotado.',
      },
      {
        icono: PackagePlus,
        titulo: 'Entra mercancía con "Compra"',
        texto: 'Registra lo que te entrega el proveedor; las existencias suben solas.',
      },
      {
        icono: PackageMinus,
        titulo: 'Sale mercancía al entregar un pedido',
        texto:
          'Las existencias bajan cuando, en Pedidos, marcas con "Entregar" las prendas que el cliente se lleva. Apartar o abonar no las descuenta.',
      },
      {
        icono: SlidersHorizontal,
        titulo: 'Corrige con "Ajuste"',
        texto: 'Si el conteo físico no cuadra. Siempre pide un motivo.',
      },
      {
        icono: History,
        titulo: 'Consulta "Movimientos"',
        texto:
          'Cuándo y por qué cambió cada talla: compras, entregas, ajustes y devoluciones. En la tarjeta ves los de una prenda; con "Movimientos de toda la escuela" ves todos juntos, por día, y puedes buscar un pedido o una compra.',
      },
    ],
    consejo: 'Aquí no hay botones de + / −: el inventario solo sube con Compras y solo baja con entregas de Pedidos (o con un ajuste).',
  },
  '/compras': {
    icono: ShoppingCart,
    titulo: 'Cómo usar Compras',
    subtitulo: 'Entrada de mercancía',
    pasos: [
      {
        icono: Plus,
        titulo: 'Nueva compra',
        texto:
          'Elige proveedor y factura, y agrega las prendas de la escuela activa con sus piezas por talla y su costo. Para comprar de otra escuela, cámbiala primero en el encabezado.',
      },
      {
        icono: Wallet,
        titulo: 'Contado o crédito',
        texto: 'A crédito queda como cuenta por pagar en Proveedores; de contado queda registrada como pagada.',
      },
      {
        icono: Filter,
        titulo: 'Revisa tus compras',
        texto: 'Filtra Todas, Por pagar o Canceladas, y toca una compra para ver su detalle.',
      },
      {
        icono: Ban,
        titulo: 'Cancelar',
        texto: 'Solo si se capturó por error: retira la mercancía del inventario.',
      },
    ],
  },
  '/caja': {
    icono: Calculator,
    titulo: 'Cómo cerrar la caja',
    subtitulo: 'Corte al terminar tu turno',
    pasos: [
      {
        icono: History,
        titulo: 'Revisa tu turno',
        texto:
          'Arriba ves lo cobrado desde el último corte (efectivo, transferencias y tarjeta), los pedidos nuevos y los movimientos de inventario: compras, llegadas del taller, ajustes y entregas.',
      },
      {
        icono: Wallet,
        titulo: 'Cuenta el dinero',
        texto:
          'Toca “Cerrar caja”. Anota las salidas de efectivo (gastos), cuenta el efectivo con todo y fondo, y escribe lo que dicen la app del banco y la terminal. El sistema te dice si cuadra, falta o sobra.',
      },
      {
        icono: Boxes,
        titulo: 'Inventario',
        texto: 'Si llegó mercancía, se dañó algo o hubo un cambio que no registraste, escríbelo en el paso de Inventario.',
      },
      {
        icono: Printer,
        titulo: 'Entrega el corte',
        texto:
          'Indica cuánto efectivo dejas de fondo para el siguiente turno; el resto se entrega. El corte se puede imprimir y firmar. El siguiente turno empieza donde terminó tu corte.',
      },
    ],
    consejo: 'Si no cuadra, explica la diferencia en Observaciones: es obligatorio para poder cerrar.',
  },
}
