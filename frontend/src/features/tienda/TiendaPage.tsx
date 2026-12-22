import { Shirt } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { EmpresaSesion } from '../../auth/sesion'
import { Campo, claseInput } from '../../components/ui'
import { POCAS_PIEZAS, contactoTienda, pieWhatsApp } from '../../domain/catalogo'
import { api, textoError } from '../../services/api'
import { fTel, soloDigitos } from '../../utils/formato'
import { useAviso, useDatos } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'

/** RFC de persona moral (12) o física (13), igual que en la API */
const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/

const limpiarRfc = (v: string) =>
  v
    .replace(/^\s*RFC\s*:?/i, '')
    .replace(/[\s-]/g, '')
    .toUpperCase()

/** Zonas horarias de México */
const ZONAS = [
  { valor: 'America/Mexico_City', etiqueta: 'Centro (CDMX, Querétaro, Guadalajara, Monterrey…)' },
  { valor: 'America/Cancun', etiqueta: 'Sureste (Quintana Roo)' },
  { valor: 'America/Chihuahua', etiqueta: 'Chihuahua' },
  { valor: 'America/Mazatlan', etiqueta: 'Pacífico (Sinaloa, Nayarit, Baja California Sur)' },
  { valor: 'America/Hermosillo', etiqueta: 'Sonora' },
  { valor: 'America/Tijuana', etiqueta: 'Noroeste (Baja California)' },
]

/** Todo como texto (así se edita); el mínimo se convierte a número al guardar */
type Formulario = Omit<EmpresaSesion, 'id' | 'minimoExistencias' | 'whatsappGerente'> & { minimo: string; whatsappGerente: string }

const aFormulario = (e: EmpresaSesion): Formulario => ({
  nombre: e.nombre,
  direccion: e.direccion,
  telefono: e.telefono,
  rfc: limpiarRfc(e.rfc),
  zonaHoraria: e.zonaHoraria,
  minimo: String(e.minimoExistencias ?? POCAS_PIEZAS),
  whatsappGerente: fTel(e.whatsappGerente ?? ''),
})

/** Datos de la tienda que salen en el ticket y en WhatsApp. Solo el gerente. */
export function TiendaPage() {
  const [actual, setActual] = useState<Formulario | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    api
      .get<EmpresaSesion>('/empresa')
      .then((e) => {
        if (vigente) setActual(aFormulario(e))
      })
      .catch((e) => vigente && setError(textoError(e, 'No se pudieron cargar los datos de la tienda')))
    return () => {
      vigente = false
    }
  }, [])

  if (error) return <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>
  if (!actual) return <p className="text-sm text-slate-500">Cargando…</p>
  return <FormTienda inicial={actual} onGuardado={setActual} />
}

function FormTienda({ inicial, onGuardado }: { inicial: Formulario; onGuardado(f: Formulario): void }) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const [f, setF] = useState(inicial)
  const [error, setError] = useState<string | null>(null)
  const cambiar = (k: keyof Formulario) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const rfc = limpiarRfc(f.rfc)
  const errorRfc = rfc && !RFC.test(rfc) ? 'Son 12 o 13 letras y números, por ejemplo MAVD850312AB4.' : null
  const minimo = /^\d{1,3}$/.test(f.minimo.trim()) ? Number(f.minimo.trim()) : null
  const whatsappGerente = soloDigitos(f.whatsappGerente)
  const errorWhatsApp = whatsappGerente && whatsappGerente.length !== 10 ? 'El WhatsApp del gerente debe tener 10 dígitos.' : null
  const cambios = (Object.keys(f) as (keyof Formulario)[]).filter((k) => f[k].trim() !== inicial[k].trim())
  const zonas = ZONAS.some((z) => z.valor === inicial.zonaHoraria)
    ? ZONAS
    : [{ valor: inicial.zonaHoraria, etiqueta: inicial.zonaHoraria }, ...ZONAS]
  const vista = { nombre: f.nombre.trim() || 'Nombre de la tienda', direccion: f.direccion.trim(), telefono: f.telefono.trim(), rfc }

  const guardar = () =>
    enviar(async () => {
      const err = !f.nombre.trim()
        ? 'Escribe el nombre de la tienda.'
        : errorRfc
          ? `El RFC no es válido. ${errorRfc}`
          : minimo === null
            ? 'El aviso de poco inventario debe ser un número de piezas entre 0 y 999.'
            : errorWhatsApp
      setError(err)
      if (err) return
      try {
        const nueva = await ejecutar(() =>
          api.patch<EmpresaSesion>('/empresa', {
            nombre: f.nombre.trim(),
            direccion: f.direccion.trim(),
            telefono: f.telefono.trim(),
            rfc,
            zonaHoraria: f.zonaHoraria,
            minimoExistencias: minimo,
            whatsappGerente,
          }),
        )
        const guardado = aFormulario(nueva)
        setF(guardado)
        onGuardado(guardado)
        avisar('Datos de la tienda guardados')
      } catch (e) {
        setError(textoError(e))
      }
    })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5"
        onSubmit={(e) => {
          e.preventDefault()
          void guardar()
        }}
      >
        <p className="text-sm text-slate-500">Estos datos salen en el ticket de cada pago y en el mensaje de WhatsApp a los papás.</p>
        <Campo etiqueta="Nombre de la tienda">
          <input className={claseInput} value={f.nombre} onChange={cambiar('nombre')} maxLength={120} placeholder="Uniformes escolares" />
        </Campo>
        <Campo etiqueta="Dirección">
          <input
            className={claseInput}
            value={f.direccion}
            onChange={cambiar('direccion')}
            maxLength={200}
            placeholder="Av. Hidalgo 214, Col. Centro"
          />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Teléfono">
            <input
              className={claseInput}
              value={f.telefono}
              onChange={cambiar('telefono')}
              maxLength={40}
              inputMode="tel"
              placeholder="442 215 3080"
            />
          </Campo>
          <Campo etiqueta="RFC (opcional)">
            <input
              className={`${claseInput} uppercase`}
              value={f.rfc}
              onChange={cambiar('rfc')}
              maxLength={20}
              autoCapitalize="characters"
              placeholder="MAVD850312AB4"
              aria-invalid={!!errorRfc}
            />
          </Campo>
        </div>
        {errorRfc && <p className="-mt-2 text-sm font-semibold text-amber-700">{errorRfc}</p>}
        <Campo etiqueta="Zona horaria">
          <select className={claseInput} value={f.zonaHoraria} onChange={cambiar('zonaHoraria')}>
            {zonas.map((z) => (
              <option key={z.valor} value={z.valor}>
                {z.etiqueta}
              </option>
            ))}
          </select>
        </Campo>
        {f.zonaHoraria !== inicial.zonaHoraria && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            La zona horaria decide en qué día cae cada venta, cobro y corte de caja. Cámbiala solo si la tienda está en otra zona.
          </p>
        )}

        <Campo etiqueta="WhatsApp del gerente">
          <input
            className={claseInput}
            value={f.whatsappGerente}
            onChange={cambiar('whatsappGerente')}
            maxLength={14}
            inputMode="tel"
            placeholder="442 183 7265"
            aria-invalid={!!errorWhatsApp}
          />
        </Campo>
        <p className="-mt-2 text-xs text-slate-500">
          {errorWhatsApp ?? 'Al cerrar caja, el corte se manda por WhatsApp a este número. Vacío = se elige el contacto al enviarlo.'}
        </p>

        <Campo etiqueta="Aviso de poco inventario">
          <div className="flex items-center gap-3">
            <input
              className={`${claseInput} w-24 text-center`}
              value={f.minimo}
              onChange={cambiar('minimo')}
              inputMode="numeric"
              maxLength={3}
              aria-invalid={minimo === null}
            />
            <span className="text-sm text-slate-600">piezas libres o menos en una talla = “por resurtir”</span>
          </div>
        </Campo>
        <p className="-mt-2 text-xs text-slate-500">
          Libres = en tienda menos lo apartado para pedidos. Con 0 solo se avisa cuando ya no queda ninguna. Cada artículo puede tener su
          propio mínimo en Catálogo.
        </p>

        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
        <div className="grid grid-cols-5 gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setF(inicial)
              setError(null)
            }}
            disabled={!cambios.length || enviando}
            className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            Deshacer
          </button>
          <button
            type="submit"
            disabled={!cambios.length || enviando}
            className="col-span-3 h-14 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            {enviando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>

      {/* Vista previa de cómo se verán el ticket y WhatsApp */}
      <aside className="space-y-3">
        <h2 className="text-sm font-bold text-slate-700">Así se verá</h2>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-navy-700 px-5 pt-5 pb-4 text-center text-white">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-white/15">
              <Shirt className="size-6" />
            </div>
            <p className="mt-2 text-xl font-extrabold break-words">{vista.nombre}</p>
            {vista.direccion && <p className="text-xs text-navy-100">{vista.direccion}</p>}
            {contactoTienda(vista) && <p className="text-xs text-navy-100">{contactoTienda(vista)}</p>}
          </div>
          <p className="p-3 text-center text-xs text-slate-400">Encabezado del ticket</p>
        </div>
        <div className="rounded-2xl bg-[#e7f8d9] p-3 text-sm whitespace-pre-line text-slate-800 shadow-sm">
          <b>🧾 {vista.nombre.toUpperCase()}</b>
          {'\n…\n'}
          {pieWhatsApp(vista) || <span className="text-slate-400">(sin dirección ni teléfono)</span>}
        </div>
        <p className="text-center text-xs text-slate-400">Mensaje de WhatsApp</p>
      </aside>
    </div>
  )
}
