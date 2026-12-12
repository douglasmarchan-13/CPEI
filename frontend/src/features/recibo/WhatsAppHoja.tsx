import { Copy, Send, Users } from 'lucide-react'
import { useState } from 'react'
import { Hoja } from '../../components/Hoja'
import { claseInput } from '../../components/ui'
import type { DatosRecibo } from '../../domain/pedidos'
import { enlaceWhatsApp, mensajeRecibo } from '../../domain/whatsapp'
import { api, seg } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { copiarTexto } from '../../utils/portapapeles'
import { fHora, fTel, soloDigitos } from '../../utils/formato'

/** Pinta *negritas* como lo hace WhatsApp */
function Burbuja({ texto }: { texto: string }) {
  const partes = texto.split(/(\*[^*\n]+\*)/g)
  return (
    <p className="text-[13px] leading-snug break-words whitespace-pre-wrap text-slate-800">
      {partes.map((parte, i) =>
        parte.startsWith('*') && parte.endsWith('*') && parte.length > 2 ? <b key={i}>{parte.slice(1, -1)}</b> : parte,
      )}
    </p>
  )
}

export function WhatsAppHoja({ recibo, abierta, onCerrar }: { recibo: DatosRecibo | null; abierta: boolean; onCerrar(): void }) {
  return (
    <Hoja abierta={abierta && !!recibo} onCerrar={onCerrar} titulo="Enviar recibo por WhatsApp">
      {recibo && <Contenido key={recibo.abono.folio} recibo={recibo} />}
    </Hoja>
  )
}

function Contenido({ recibo }: { recibo: DatosRecibo }) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const p = recibo.pedido
  const mensaje = mensajeRecibo(recibo)
  const [tel, setTel] = useState(fTel(p.tel))
  const [hora] = useState(() => fHora(new Date().toISOString()))

  // Acepta "442 123 4567", "+52 442…", "52442…"
  const digitos = soloDigitos(tel).replace(/^52(?=\d{10}$)/, '')
  const valido = digitos.length === 10

  const alEnviar = () => {
    // Recuerda el número corregido (si falla, no impide abrir WhatsApp)
    if (digitos !== p.tel) ejecutar(() => api.patch(`/pedidos/${seg(p.id)}/telefono`, { tel: digitos })).catch(() => undefined)
    avisar(`Abriendo WhatsApp de ${p.tutor}…`)
  }

  return (
    <>
      <div className="rounded-2xl bg-whatsapp-fondo p-3">
        <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-whatsapp-burbuja px-3 py-2 shadow-sm">
          <Burbuja texto={mensaje} />
          <p className="mt-1 text-right text-[10px] text-slate-500">{hora} ✓✓</p>
        </div>
      </div>

      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-bold text-slate-700">
          WhatsApp de {p.parentesco.toLowerCase()}: {p.tutor}
        </span>
        <div className="flex items-center gap-2">
          <span className="grid h-14 place-items-center rounded-2xl border-2 border-slate-200 bg-slate-100 px-3 font-bold text-slate-600">
            +52
          </span>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={16}
            value={tel}
            onChange={(e) => setTel(e.target.value)}
            className={`${claseInput} flex-1 font-bold tracking-wide`}
          />
        </div>
        {!valido && tel && <span className="mt-1 block text-sm font-semibold text-red-600">Escribe un número de 10 dígitos.</span>}
      </label>

      <a
        href={valido ? enlaceWhatsApp(mensaje, digitos) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        onClick={alEnviar}
        aria-disabled={!valido}
        className={`mt-4 flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-whatsapp text-lg font-bold text-white shadow-md hover:bg-whatsapp-dark ${valido ? '' : 'pointer-events-none opacity-40'}`}
      >
        <Send className="size-6" />
        Enviar a este número
      </a>
      <a
        href={enlaceWhatsApp(mensaje)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-whatsapp font-bold text-whatsapp-dark hover:bg-emerald-50"
      >
        <Users className="size-5" />
        Elegir contacto en WhatsApp
      </a>
      <button
        type="button"
        onClick={async () => {
          const copiado = await copiarTexto(mensaje)
          avisar(copiado ? 'Ticket copiado' : 'No se pudo copiar', copiado ? 'ok' : 'alerta')
        }}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 font-bold text-slate-700 hover:bg-slate-200"
      >
        <Copy className="size-5" />
        Copiar texto del ticket
      </button>
      <p className="mt-3 text-center text-xs text-slate-500">Se abre WhatsApp con el ticket ya redactado; solo hay que tocar “Enviar”.</p>
    </>
  )
}
