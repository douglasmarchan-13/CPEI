import { Ban, FileText, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Hoja } from '../../components/Hoja'
import { BadgeEscuela, IconoPrenda, claseInput } from '../../components/ui'
import { escuelaDe } from '../../domain/catalogo'
import { agruparRenglones, estadoPagoCompra, piezasCompra } from '../../domain/compras'
import { faltantesParaCancelar } from '../../domain/operaciones'
import type { Compra } from '../../domain/tipos'
import { useAuth } from '../../auth/sesion'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { fFecha, mxn2, plural } from '../../utils/formato'
import { ESTILO_TONO } from '../proveedores/estilos'

export function DetalleCompraHoja({ compraId, onCerrar }: { compraId: string | null; onCerrar(): void }) {
  const { datos } = useDatos()
  const compra = compraId ? datos.compras.find((c) => c.id === compraId) : undefined
  return (
    <Hoja
      abierta={!!compra}
      onCerrar={onCerrar}
      titulo={compra ? `Compra ${compra.id}` : ''}
      subtitulo={compra && `${compra.proveedor} · ${fFecha(compra.fecha)}`}
      ancho="lg"
    >
      {compra && <Contenido key={compra.id} compra={compra} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function Contenido({ compra: c, onCerrar }: { compra: Compra; onCerrar(): void }) {
  const { datos, ejecutar } = useDatos()
  const { usuario } = useAuth()
  // Cancelar retira mercancía y borra la cuenta por pagar: solo el gerente
  const puedeCancelar = usuario?.rol === 'gerente'
  const { avisar } = useAviso()
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const estado = estadoPagoCompra(datos, c)
  const faltan = c.cancelada ? [] : faltantesParaCancelar(datos, c.id)
  const piezas = piezasCompra(c)

  const cancelar = async () => {
    try {
      await ejecutar(() => api.post(`/compras/${seg(c.id)}/cancelar`, { motivo }))
      onCerrar()
      avisar(`Compra ${c.id} cancelada: se retiraron ${piezas} ${plural(piezas, 'pieza', 'piezas')} del inventario`, 'alerta')
    } catch (e) {
      avisar(textoError(e, 'No se pudo cancelar la compra'), 'alerta')
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <Dato etiqueta="Factura" valor={c.factura} />
        <Dato etiqueta="Pago" valor={c.pago === 'contado' ? 'De contado' : 'A crédito'} />
      </div>

      {c.cancelada ? (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">
          <Ban className="size-5 shrink-0" />
          Cancelada el {fFecha(c.cancelada)}. La mercancía se retiró del inventario.
        </p>
      ) : (
        estado && (
          <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${ESTILO_TONO[estado.tono].chip}`}>
            {estado.etiqueta}
          </p>
        )
      )}

      <div className="mt-4 space-y-3">
        {agruparRenglones(c).map((g) => (
          <div key={g.itemId} className="rounded-2xl border border-slate-200 p-3">
            <div className="flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                <IconoPrenda prenda={g.prenda} className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="leading-snug font-bold text-slate-900">{g.prenda}</p>
                <BadgeEscuela escuela={escuelaDe(g.escuela)} />
              </div>
            </div>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="py-1 font-semibold">Talla</th>
                  <th className="py-1 text-right font-semibold">Piezas</th>
                  <th className="py-1 text-right font-semibold">Costo</th>
                  <th className="py-1 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                {g.tallas.map((t) => (
                  <tr key={t.talla} className="border-t border-slate-100">
                    <td className="py-1.5 font-bold text-navy-700">T{t.talla}</td>
                    <td className="py-1.5 text-right">{t.cantidad}</td>
                    <td className="py-1.5 text-right">{mxn2(t.costo)}</td>
                    <td className="py-1.5 text-right font-semibold">{mxn2(t.cantidad * t.costo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {c.notas && (
        <p className="mt-3 flex gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          <FileText className="size-4 shrink-0" />
          {c.notas}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-100 p-4">
        <span className="font-bold text-slate-600">
          Total · {piezas} {plural(piezas, 'pieza', 'piezas')}
        </span>
        <span className="text-2xl font-extrabold text-slate-900">{mxn2(c.total)}</span>
      </div>

      {!c.cancelada &&
        puedeCancelar &&
        (cancelando ? (
          <div className="mt-5 rounded-2xl border-2 border-red-300 bg-red-50 p-4">
            <p className="flex items-center gap-2 font-bold text-red-900">
              <TriangleAlert className="size-5 shrink-0 text-red-600" />
              ¿Cancelar esta compra?
            </p>
            <p className="mt-1 text-sm text-red-900">
              Se retirarán {piezas} {plural(piezas, 'pieza', 'piezas')} del inventario y se eliminará su cuenta en Proveedores. Úsalo solo
              si la compra se capturó por error o se devolvió la mercancía.
            </p>
            <input
              className={`${claseInput} mt-3`}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Motivo (opcional)"
            />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCancelando(false)}
                className="h-12 rounded-xl border-2 border-slate-200 bg-white font-bold text-slate-600"
              >
                No, volver
              </button>
              <button type="button" onClick={cancelar} className="h-12 rounded-xl bg-red-600 font-bold text-white hover:bg-red-700">
                Sí, cancelar compra
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => setCancelando(true)}
              disabled={faltan.length > 0}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-red-200 font-bold text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              <Ban className="size-5" />
              Cancelar compra
            </button>
            {faltan.length > 0 && (
              <p className="mt-2 text-center text-xs text-slate-500">
                No se puede cancelar: parte de la mercancía ya salió del inventario ({faltan.join(', ')}). Usa un ajuste de inventario.
              </p>
            )}
          </div>
        ))}
    </>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">{etiqueta}</p>
      <p className="font-semibold text-slate-900">{valor}</p>
    </div>
  )
}
