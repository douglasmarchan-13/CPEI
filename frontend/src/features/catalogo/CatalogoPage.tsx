import { Plus, School, Shirt, Tag } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/sesion'
import { Hoja } from '../../components/Hoja'
import { BadgeEscuela, Campo, IconoPrenda, Vacio, claseInput } from '../../components/ui'
import { ESCUELAS, PRENDAS_EMPRESA, escuelaDe, precioDe } from '../../domain/catalogo'
import { api, textoError } from '../../services/api'
import { useAviso, useDatos, useEscuela } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { mxn } from '../../utils/formato'
import { SubtituloEscuela } from '../escuela/CambiarEscuela'

/**
 * Colores para la etiqueta de cada escuela. Las clases van escritas completas
 * para que Tailwind las incluya al compilar.
 */
const COLORES = [
  { nombre: 'Azul cielo', chip: 'bg-sky-100 text-sky-800', punto: 'bg-sky-500' },
  { nombre: 'Violeta', chip: 'bg-violet-100 text-violet-800', punto: 'bg-violet-500' },
  { nombre: 'Rosa', chip: 'bg-pink-100 text-pink-800', punto: 'bg-pink-500' },
  { nombre: 'Índigo', chip: 'bg-indigo-100 text-indigo-800', punto: 'bg-indigo-500' },
  { nombre: 'Verde', chip: 'bg-emerald-100 text-emerald-800', punto: 'bg-emerald-500' },
  { nombre: 'Ámbar', chip: 'bg-amber-100 text-amber-800', punto: 'bg-amber-500' },
  { nombre: 'Rojo', chip: 'bg-red-100 text-red-800', punto: 'bg-red-500' },
  { nombre: 'Turquesa', chip: 'bg-teal-100 text-teal-800', punto: 'bg-teal-500' },
  { nombre: 'Gris', chip: 'bg-slate-100 text-slate-800', punto: 'bg-slate-500' },
] as const

/** "Colegio Benito Juárez" → "colegio-benito-juarez" (máx. n caracteres) */
const clave = (texto: string, max: number) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/, '') || 'x'

/** Escuelas, prendas y artículos (prenda + escuela + precio). Escuelas, solo el gerente. */
export function CatalogoPage() {
  const { datos } = useDatos()
  const { escuela } = useEscuela()
  const esGerente = useAuth().usuario?.rol === 'gerente'
  const [hoja, setHoja] = useState<null | 'escuela' | 'prenda' | 'articulo'>(null)

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        Da de alta las escuelas que atiendes, las prendas que vendes y el precio de cada prenda por escuela. Los artículos que ves son los
        de la escuela activa; para otra escuela, cámbiala en el encabezado. Las existencias se cargan después con <b>Compras</b> o con un
        ajuste en <b>Inventario</b>.
      </p>

      {/* ----- Escuelas ----- */}
      <section>
        <Encabezado titulo="Escuelas" onAgregar={esGerente ? () => setHoja('escuela') : undefined} />
        {ESCUELAS.length ? (
          <div className="flex flex-wrap gap-2">
            {ESCUELAS.map((e) => (
              <span key={e.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <BadgeEscuela escuela={e} />
                <span className="mt-1 block text-sm font-semibold text-slate-700">{e.nombre}</span>
              </span>
            ))}
          </div>
        ) : (
          <Vacio
            icono={School}
            titulo="Sin escuelas"
            texto={esGerente ? 'Agrega la primera escuela.' : 'Pide a tu gerente que agregue la escuela.'}
          />
        )}
      </section>

      {/* ----- Prendas ----- */}
      <section>
        <Encabezado titulo="Prendas" onAgregar={() => setHoja('prenda')} />
        {PRENDAS_EMPRESA.length ? (
          <ul className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {PRENDAS_EMPRESA.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <IconoPrenda prenda={p.nombre} className="size-9 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800">{p.nombre}</p>
                  <p className="text-xs text-slate-500">+{mxn(p.aumentoPorTalla)} por cada talla arriba de la 4</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio icono={Shirt} titulo="Sin prendas" texto="Agrega las prendas que vendes." />
        )}
      </section>

      {/* ----- Artículos ----- */}
      <section>
        <Encabezado
          titulo={ESCUELAS.some((e) => e.id === escuela) ? `Artículos de ${escuelaDe(escuela).corto}` : 'Artículos y precios'}
          onAgregar={() => setHoja('articulo')}
          deshabilitado={!ESCUELAS.length || !PRENDAS_EMPRESA.length}
        />
        {datos.inventario.length ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                  <th className="p-3 font-bold">Prenda</th>
                  <th className="p-3 text-right font-bold">Precio T4</th>
                  <th className="p-3 text-right font-bold">Precio T14</th>
                </tr>
              </thead>
              <tbody>
                {datos.inventario.map((it) => (
                  <tr key={it.id} className="border-b border-slate-100 last:border-0">
                    <td className="p-3 font-semibold text-slate-800">{it.prenda}</td>
                    <td className="p-3 text-right tabular-nums">{mxn(precioDe(it, 4))}</td>
                    <td className="p-3 text-right tabular-nums">{mxn(precioDe(it, 14))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Vacio
            icono={Tag}
            titulo="Sin artículos"
            texto={
              ESCUELAS.length
                ? 'Esta escuela todavía no tiene artículos. Agrega el precio de cada prenda.'
                : 'Agrega escuelas y prendas, y después el precio de cada prenda por escuela.'
            }
          />
        )}
      </section>

      <Hoja abierta={hoja === 'escuela'} onCerrar={() => setHoja(null)} titulo="Nueva escuela">
        {hoja === 'escuela' && <NuevaEscuela onCerrar={() => setHoja(null)} />}
      </Hoja>
      <Hoja abierta={hoja === 'prenda'} onCerrar={() => setHoja(null)} titulo="Nueva prenda">
        {hoja === 'prenda' && <NuevaPrenda onCerrar={() => setHoja(null)} />}
      </Hoja>
      <Hoja abierta={hoja === 'articulo'} onCerrar={() => setHoja(null)} titulo="Nuevo artículo" subtitulo={<SubtituloEscuela />}>
        {hoja === 'articulo' && <NuevoArticulo onCerrar={() => setHoja(null)} />}
      </Hoja>
    </div>
  )
}

function Encabezado({ titulo, onAgregar, deshabilitado }: { titulo: string; onAgregar?: () => void; deshabilitado?: boolean }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-extrabold text-slate-900">{titulo}</h2>
      {onAgregar && (
        <button
          type="button"
          onClick={onAgregar}
          disabled={deshabilitado}
          className="flex h-10 items-center gap-1.5 rounded-xl bg-navy-700 px-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-40"
        >
          <Plus className="size-4" /> Agregar
        </button>
      )}
    </div>
  )
}

function Guardar({ enviando, error, onCerrar }: { enviando: boolean; error: string | null; onCerrar(): void }) {
  return (
    <>
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <div className="grid grid-cols-5 gap-3 pt-2">
        <button
          type="button"
          onClick={onCerrar}
          className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={enviando}
          className="col-span-3 h-14 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:opacity-50"
        >
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </>
  )
}

/** Envía el formulario a la API, recarga los datos y avisa */
function useAlta(onCerrar: () => void) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const [error, setError] = useState<string | null>(null)
  const guardar = (validar: () => string | null, peticion: () => Promise<unknown>, mensaje: string) =>
    enviar(async () => {
      const err = validar()
      setError(err)
      if (err) return
      try {
        await ejecutar(peticion)
        avisar(mensaje)
        onCerrar()
      } catch (e) {
        setError(textoError(e))
      }
    })
  return { enviando, error, guardar }
}

function NuevaEscuela({ onCerrar }: { onCerrar(): void }) {
  const [nombre, setNombre] = useState('')
  const [corto, setCorto] = useState('')
  const [color, setColor] = useState<number>(ESCUELAS.length % COLORES.length)
  const { enviando, error, guardar } = useAlta(onCerrar)
  const c = COLORES[color]

  const enviar = () => {
    const nombreCorto = corto.trim() || nombre.trim()
    // Clave única corta (bj, mh…): iniciales del nombre corto; si ya existe, con número
    let base = clave(
      nombreCorto
        .split(/\s+/)
        .map((p) => p[0])
        .join(''),
      16,
    )
    if (base.length < 2) base = clave(nombreCorto, 16)
    let k = base
    for (let i = 2; ESCUELAS.some((e) => e.id === k); i++) k = `${base}${i}`
    return guardar(
      () => (!nombre.trim() ? 'Escribe el nombre de la escuela.' : null),
      () =>
        api.post('/escuelas', {
          clave: k,
          nombre: nombre.trim(),
          corto: nombreCorto.slice(0, 40),
          chip: c.chip,
          punto: c.punto,
          orden: ESCUELAS.length + 1,
        }),
      `Escuela ${nombreCorto} agregada`,
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void enviar()
      }}
    >
      <Campo etiqueta="Nombre completo">
        <input
          className={claseInput}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Colegio Benito Juárez"
          autoFocus
        />
      </Campo>
      <Campo etiqueta="Nombre corto (para etiquetas)">
        <input className={claseInput} value={corto} onChange={(e) => setCorto(e.target.value)} placeholder="Benito Juárez" maxLength={40} />
      </Campo>
      <div>
        <span className="mb-1.5 block text-sm font-bold text-slate-700">Color</span>
        <div className="flex flex-wrap gap-2">
          {COLORES.map((x, i) => (
            <button
              key={x.nombre}
              type="button"
              onClick={() => setColor(i)}
              aria-label={x.nombre}
              title={x.nombre}
              className={`grid size-10 place-items-center rounded-full ${x.chip} ${i === color ? 'ring-2 ring-navy-600 ring-offset-2' : ''}`}
            >
              <span className={`size-4 rounded-full ${x.punto}`} />
            </button>
          ))}
        </div>
        <div className="mt-3">
          <BadgeEscuela
            escuela={{ id: 'vista', nombre, corto: corto.trim() || nombre.trim() || 'Vista previa', chip: c.chip, punto: c.punto }}
          />
        </div>
      </div>
      <Guardar enviando={enviando} error={error} onCerrar={onCerrar} />
    </form>
  )
}

function NuevaPrenda({ onCerrar }: { onCerrar(): void }) {
  const [nombre, setNombre] = useState('')
  const [aumento, setAumento] = useState('10')
  const { enviando, error, guardar } = useAlta(onCerrar)

  const enviar = () => {
    const base = clave(nombre, 26)
    let k = base
    for (let i = 2; PRENDAS_EMPRESA.some((p) => p.id === k); i++) k = `${base}-${i}`
    const monto = Number.parseFloat(aumento)
    return guardar(
      () => (!nombre.trim() ? 'Escribe el nombre de la prenda.' : !(monto >= 0) ? 'El aumento por talla debe ser 0 o más.' : null),
      () => api.post('/prendas', { clave: k, nombre: nombre.trim(), aumentoPorTalla: Math.round(monto * 100) / 100 }),
      `Prenda ${nombre.trim()} agregada`,
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void enviar()
      }}
    >
      <Campo etiqueta="Nombre">
        <input
          className={claseInput}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Playera polo blanca con escudo"
          autoFocus
        />
      </Campo>
      <Campo etiqueta="Aumento por talla (más tela)">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          className={claseInput}
          value={aumento}
          onChange={(e) => setAumento(e.target.value)}
        />
      </Campo>
      <p className="text-xs text-slate-500">El precio de la talla 4 se fija en cada artículo; cada talla arriba suma este monto.</p>
      <Guardar enviando={enviando} error={error} onCerrar={onCerrar} />
    </form>
  )
}

function NuevoArticulo({ onCerrar }: { onCerrar(): void }) {
  const { datos } = useDatos()
  // Siempre para la escuela activa (datos.inventario ya es solo de esa escuela)
  const { escuela } = useEscuela()
  const existentes = new Set(datos.inventario.filter((it) => it.escuela === escuela).map((it) => it.prenda))
  const libres = PRENDAS_EMPRESA.filter((p) => !existentes.has(p.nombre))
  const [prenda, setPrenda] = useState('')
  const [precio, setPrecio] = useState('')
  const { enviando, error, guardar } = useAlta(onCerrar)
  const elegida = libres.find((p) => p.id === prenda) ?? libres[0]

  const enviar = () => {
    const monto = Number.parseFloat(precio)
    return guardar(
      () => (!elegida ? 'Esta escuela ya tiene todas las prendas.' : !(monto >= 0) ? 'Escribe el precio de la talla 4.' : null),
      () => api.post('/inventario', { escuela, prenda: elegida!.id, precio: Math.round(monto * 100) / 100 }),
      `${elegida?.nombre} agregada a ${ESCUELAS.find((e) => e.id === escuela)?.corto ?? escuela}`,
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void enviar()
      }}
    >
      <Campo etiqueta="Prenda">
        <select className={claseInput} value={elegida?.id ?? ''} onChange={(e) => setPrenda(e.target.value)} disabled={!libres.length}>
          {libres.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
          {!libres.length && <option value="">Ya tiene todas las prendas</option>}
        </select>
      </Campo>
      <Campo etiqueta="Precio de la talla 4">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          className={claseInput}
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
          placeholder="240"
        />
      </Campo>
      {elegida && Number.parseFloat(precio) >= 0 && (
        <p className="text-xs text-slate-500">
          Talla 14: {mxn(Number.parseFloat(precio) + elegida.aumentoPorTalla * 5)} (+{mxn(elegida.aumentoPorTalla)} por talla)
        </p>
      )}
      <Guardar enviando={enviando} error={error} onCerrar={onCerrar} />
    </form>
  )
}
