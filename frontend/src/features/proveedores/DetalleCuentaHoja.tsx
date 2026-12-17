import { CircleCheck, Contact, Copy, Landmark, MessageCircle, Package, Phone, StickyNote, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Hoja } from '../../components/Hoja'
import { contactoDe, estadoCuenta } from '../../domain/proveedores'
import type { CuentaPorPagar } from '../../domain/tipos'
import { useAviso, useDatos } from '../../store/contextos'
import { copiarTexto } from '../../utils/portapapeles'
import { DIA_MS, fClabe, fFecha, fTel, mxn2, soloDigitos } from '../../utils/formato'
import { ESTILO_TONO, ICONO_TIPO } from './estilos'

interface Props {
  cuentaId: string | null
  onCerrar(): void
  onPagar(id: string): void
  onDeshacer(id: string): void
}

function Dato({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">{k}</p>
      <p className="leading-tight font-bold text-slate-900">{v}</p>
    </div>
  )
}

function Renglon({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 p-3">
      <span className="text-slate-500">{k}</span>
      <span className="text-right font-semibold">{v}</span>
    </div>
  )
}

export function DetalleCuentaHoja({ cuentaId, onCerrar, onPagar, onDeshacer }: Props) {
  const { datos } = useDatos()
  const cuenta = cuentaId ? datos.proveedores.find((c) => c.id === cuentaId) : undefined
  const Icono = cuenta ? (ICONO_TIPO[cuenta.tipo] ?? Package) : Package
  return (
    <Hoja
      abierta={!!cuenta}
      onCerrar={onCerrar}
      titulo={cuenta?.proveedor ?? ''}
      subtitulo={
        cuenta && (
          <span className="flex items-center gap-1.5">
            <Icono className="size-4" />
            {cuenta.tipo}
            {contactoDe(cuenta).ciudad ? ` · ${contactoDe(cuenta).ciudad}` : ''}
          </span>
        )
      }
    >
      {cuenta && <Contenido cuenta={cuenta} onPagar={() => onPagar(cuenta.id)} onDeshacer={() => onDeshacer(cuenta.id)} />}
    </Hoja>
  )
}

function Contenido({ cuenta: c, onPagar, onDeshacer }: { cuenta: CuentaPorPagar; onPagar(): void; onDeshacer(): void }) {
  const { avisar } = useAviso()
  const info = contactoDe(c)
  const { tono, etiqueta } = estadoCuenta(c)
  const estilo = ESTILO_TONO[tono]
  const compra = c.compra || new Date(new Date(c.vence).getTime() - 30 * DIA_MS).toISOString()
  const tel = soloDigitos(info.tel ?? '')

  return (
    <>
      <div className={`rounded-2xl p-5 text-white ${c.pagado ? 'bg-emerald-600' : 'bg-navy-700'}`}>
        <p className="text-xs font-bold tracking-wide uppercase opacity-80">{c.pagado ? 'Monto pagado' : 'Monto a pagar'}</p>
        <p className="text-4xl font-extrabold">{mxn2(c.monto)}</p>
        <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${estilo.chip}`}>
          <estilo.icono className="size-3.5" />
          {etiqueta}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Dato k="Factura" v={c.factura} />
        <Dato k="Crédito" v={info.credito ?? '—'} />
        <Dato k="Fecha de compra" v={fFecha(compra)} />
        <Dato k="Fecha límite" v={fFecha(c.vence)} />
      </div>

      <div className="mt-3 rounded-xl border border-slate-200 p-3">
        <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Concepto</p>
        <p className="text-slate-800">{c.concepto}</p>
      </div>
      {c.notas && (
        <div className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <StickyNote className="size-5 shrink-0 text-amber-600" />
          <p className="text-sm text-amber-900">{c.notas}</p>
        </div>
      )}

      {(info.contacto || tel) && (
        <>
          <h3 className="mt-5 mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
            <Contact className="size-4" />
            Contacto
          </h3>
          <div className="rounded-2xl border border-slate-200 p-4">
            <p className="font-bold text-slate-900">{info.contacto || c.proveedor}</p>
            {tel && (
              <>
                <p className="text-slate-500">{fTel(tel)}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${tel}`}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-slate-200 font-bold text-navy-700 hover:bg-slate-50"
                  >
                    <Phone className="size-5" />
                    Llamar
                  </a>
                  <a
                    href={`https://wa.me/52${tel}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp font-bold text-white hover:bg-whatsapp-dark"
                  >
                    <MessageCircle className="size-5" />
                    WhatsApp
                  </a>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {info.clabe && (
        <>
          <h3 className="mt-5 mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
            <Landmark className="size-4" />
            Datos para transferir
          </h3>
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            <Renglon k="Beneficiario" v={c.proveedor} />
            <Renglon k="Banco" v={info.banco} />
            <Renglon k="RFC" v={info.rfc} />
            <div className="p-3">
              <p className="text-sm text-slate-500">CLABE interbancaria</p>
              <div className="mt-1 flex items-center gap-2">
                <p className="flex-1 font-mono text-lg font-bold tracking-wide text-slate-900">{fClabe(info.clabe)}</p>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copiarTexto(info.clabe ?? '')
                    avisar(ok ? 'CLABE copiada' : 'No se pudo copiar', ok ? 'ok' : 'alerta')
                  }}
                  className="flex h-10 items-center gap-1.5 rounded-lg bg-navy-50 px-3 text-sm font-bold text-navy-700 hover:bg-navy-100"
                >
                  <Copy className="size-4" />
                  Copiar
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {!info.clabe && !c.pagado && (
        <p className="mt-5 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <Landmark className="size-4 shrink-0" />
          Este proveedor no tiene CLABE registrada. El gerente puede agregarla en Directorio de proveedores.
        </p>
      )}

      <div className="mt-5">
        {c.pagado ? (
          <button
            type="button"
            onClick={onDeshacer}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
          >
            <Undo2 className="size-5" />
            Deshacer pago
          </button>
        ) : (
          <button
            type="button"
            onClick={onPagar}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-bold text-white shadow-md hover:bg-emerald-700"
          >
            <CircleCheck className="size-6" />
            Marcar como pagado
          </button>
        )}
      </div>
    </>
  )
}
