import {
  Calendar,
  CircleCheck,
  Clock3,
  Layers,
  Package,
  Scissors,
  Shirt,
  ShoppingCart,
  Stamp,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { TonoCuenta } from '../../domain/proveedores'
import type { TipoCompra } from '../../domain/tipos'

export const ICONO_TIPO: Record<TipoCompra, LucideIcon> = {
  Telas: Layers,
  Maquila: Scissors,
  Bordado: Stamp,
  Avíos: Package,
  Tejido: Shirt,
  Prendas: ShoppingCart,
}

export const ESTILO_TONO: Record<TonoCuenta, { borde: string; chip: string; icono: LucideIcon }> = {
  pagado: { borde: 'border-l-emerald-500', chip: 'bg-emerald-100 text-emerald-700', icono: CircleCheck },
  vencido: { borde: 'border-l-red-500', chip: 'bg-red-100 text-red-700', icono: TriangleAlert },
  pronto: { borde: 'border-l-amber-400', chip: 'bg-amber-100 text-amber-800', icono: Clock3 },
  normal: { borde: 'border-l-slate-300', chip: 'bg-slate-100 text-slate-600', icono: Calendar },
}
