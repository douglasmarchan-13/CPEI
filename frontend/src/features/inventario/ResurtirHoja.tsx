import { PackageCheck, PackagePlus } from 'lucide-react'
import { Exportar } from '../../components/Exportar'
import { Hoja } from '../../components/Hoja'
import { IconoPrenda, Vacio } from '../../components/ui'
import { AVISO_INVENTARIO, escuelaDe } from '../../domain/catalogo'
import type { RenglonResurtir } from '../../domain/inventario'
import { hojaResurtir, nombreAlcance, subtitulo } from '../../domain/reportes'
import type { Talla } from '../../domain/tipos'
import { useEscuela } from '../../store/contextos'
import { plural } from '../../utils/formato'

/**
 * Tallas por resurtir de la escuela activa, agrupadas por prenda, con lo que se sugiere comprar.
 * "Registrar compra" abre la compra con las piezas sugeridas ya escritas.
 */
export function ResurtirHoja({
  abierta,
  renglones,
  onCerrar,
  onComprar,
}: {
  abierta: boolean
  renglones: RenglonResurtir[]
  onCerrar(): void
  onComprar(itemId: string, piezas: Partial<Record<Talla, number>>): void
}) {
  const { escuela } = useEscuela()
  // Agrupa por prenda conservando el orden (primero lo que no tiene piezas libres)
  const grupos = new Map<string, RenglonResurtir[]>()
  for (const r of renglones) grupos.set(r.item.id, [...(grupos.get(r.item.id) ?? []), r])
  const sugerido = renglones.reduce((s, r) => s + r.sugerido, 0)

  return (
    <Hoja
      abierta={abierta}
      onCerrar={onCerrar}
      titulo="Lista para resurtir"
      ancho="lg"
      subtitulo={`${renglones.length} ${plural(renglones.length, 'talla', 'tallas')} · ${sugerido} ${plural(sugerido, 'pieza sugerida', 'piezas sugeridas')}`}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-md text-sm text-slate-600">
            Tallas con el mínimo de piezas <b>libres</b> o menos (lo apartado para pedidos no cuenta). Lo sugerido completa el doble del
            mínimo. El mínimo de la tienda es <b>{AVISO_INVENTARIO.minimo}</b>; cada artículo puede tener el suyo en Catálogo.
          </p>
          <Exportar
            archivo={`por-resurtir-${escuelaDe(escuela).corto}`}
            hojas={() => [hojaResurtir(renglones, subtitulo(nombreAlcance(escuela)))]}
          />
        </div>

        {grupos.size ? (
          [...grupos.values()].map((lista) => {
            const it = lista[0].item
            return (
              <section key={it.id} className="rounded-2xl border border-slate-200 p-3">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <IconoPrenda prenda={it.prenda} className="size-5" />
                  </div>
                  <p className="min-w-0 flex-1 truncate font-bold text-slate-900">{it.prenda}</p>
                  <button
                    type="button"
                    onClick={() => onComprar(it.id, Object.fromEntries(lista.map((r) => [r.talla, r.sugerido])))}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-navy-700 px-3 text-sm font-bold text-white hover:bg-navy-800"
                  >
                    <PackagePlus className="size-4" />
                    Registrar compra
                  </button>
                </div>
                <table className="mt-2 w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] text-slate-500 uppercase">
                      <th className="py-1 font-bold">Talla</th>
                      <th className="py-1 text-right font-bold">En tienda</th>
                      <th className="py-1 text-right font-bold">Apartadas</th>
                      <th className="py-1 text-right font-bold">Libres</th>
                      <th className="py-1 text-right font-bold">Mín.</th>
                      <th className="py-1 text-right font-bold">Comprar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((r) => (
                      <tr key={r.talla} className="border-t border-slate-100">
                        <td className="py-1.5 font-bold">T{r.talla}</td>
                        <td className="py-1.5 text-right">{r.existencia}</td>
                        <td className="py-1.5 text-right text-amber-700">{r.apartadas || '—'}</td>
                        <td className={`py-1.5 text-right font-extrabold ${r.disponible ? 'text-orange-600' : 'text-red-600'}`}>
                          {r.disponible}
                        </td>
                        <td className="py-1.5 text-right text-slate-500">{r.minimo}</td>
                        <td className="py-1.5 text-right font-extrabold text-navy-700">{r.sugerido}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )
          })
        ) : (
          <Vacio icono={PackageCheck} titulo="Nada por resurtir" texto="Todas las tallas tienen más piezas libres que su mínimo." />
        )}
      </div>
    </Hoja>
  )
}
