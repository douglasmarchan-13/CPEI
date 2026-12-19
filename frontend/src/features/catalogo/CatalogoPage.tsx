import { Pencil, Plus, School, Shirt, Tag } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../../auth/sesion'
import { Hoja } from '../../components/Hoja'
import { BadgeEscuela, Campo, IconoPrenda, Segmentado, Vacio, claseInput } from '../../components/ui'
import {
  AVISO_INVENTARIO,
  ESCUELAS,
  ESCUELAS_CATALOGO,
  PRENDAS_CATALOGO,
  PRENDAS_EMPRESA,
  escuelaDe,
  precioDe,
  seOfrece,
} from '../../domain/catalogo'
import { piezasTotales } from '../../domain/inventario'
import type { ItemInventario } from '../../domain/tipos'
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

type HojaAbierta = { tipo: 'escuela' | 'prenda' | 'articulo'; id?: string } | null

/** Escuelas, prendas y artículos (prenda + escuela + precio). Escuelas y cambios, solo el gerente. */
export function CatalogoPage() {
  const { datos } = useDatos()
  const { escuela } = useEscuela()
  const esGerente = useAuth().usuario?.rol === 'gerente'
  const [hoja, setHoja] = useState<HojaAbierta>(null)
  const cerrar = () => setHoja(null)
  const escuelaEditada = hoja?.tipo === 'escuela' && hoja.id ? ESCUELAS_CATALOGO.find((e) => e.id === hoja.id) : undefined
  const prendaEditada = hoja?.tipo === 'prenda' && hoja.id ? PRENDAS_CATALOGO.find((p) => p.id === hoja.id) : undefined
  const articuloEditado = hoja?.tipo === 'articulo' && hoja.id ? datos.inventario.find((i) => i.id === hoja.id) : undefined

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        Da de alta las escuelas que atiendes, las prendas que vendes y el precio de cada prenda por escuela. Los artículos que ves son los
        de la escuela activa; para otra escuela, cámbiala en el encabezado. Las existencias se cargan después con <b>Compras</b> o con un
        ajuste en <b>Inventario</b>.{esGerente && ' Toca cualquier escuela, prenda o artículo para corregirlo o darlo de baja.'}
      </p>

      {/* ----- Escuelas ----- */}
      <section>
        <Encabezado titulo="Escuelas" onAgregar={esGerente ? () => setHoja({ tipo: 'escuela' }) : undefined} />
        {ESCUELAS_CATALOGO.length ? (
          <div className="flex flex-wrap gap-2">
            {ESCUELAS_CATALOGO.map((e) => (
              <Tarjeta
                key={e.id}
                onEditar={esGerente ? () => setHoja({ tipo: 'escuela', id: e.id }) : undefined}
                deBaja={e.activa === false}
                etiqueta={`Editar ${e.corto}`}
              >
                <BadgeEscuela escuela={e} />
                <span className="mt-1 block text-sm font-semibold text-slate-700">{e.nombre}</span>
                {e.activa === false && <DeBaja texto="Dada de baja" />}
              </Tarjeta>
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
        <Encabezado titulo="Prendas" onAgregar={() => setHoja({ tipo: 'prenda' })} />
        {PRENDAS_CATALOGO.length ? (
          <ul className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {PRENDAS_CATALOGO.map((p) => (
              <li key={p.id}>
                <Tarjeta
                  onEditar={esGerente ? () => setHoja({ tipo: 'prenda', id: p.id }) : undefined}
                  deBaja={p.activa === false}
                  etiqueta={`Editar ${p.nombre}`}
                  ancha
                >
                  <span className="flex items-center gap-3">
                    <IconoPrenda prenda={p.nombre} className="size-9 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-slate-800">{p.nombre}</span>
                      <span className="block text-xs text-slate-500">+{mxn(p.aumentoPorTalla)} por cada talla arriba de la 4</span>
                      {p.activa === false && <DeBaja texto="Dada de baja: no se vende" />}
                    </span>
                  </span>
                </Tarjeta>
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
          onAgregar={() => setHoja({ tipo: 'articulo' })}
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
                  {esGerente && (
                    <th className="w-12 p-3">
                      <span className="sr-only">Editar</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {datos.inventario.map((it) => (
                  <tr key={it.id} className={`border-b border-slate-100 last:border-0 ${seOfrece(it) ? '' : 'bg-slate-50 text-slate-400'}`}>
                    <td className="p-3">
                      <span className={`font-semibold ${seOfrece(it) ? 'text-slate-800' : ''}`}>{it.prenda}</span>
                      {!seOfrece(it) && <DeBaja texto={it.activo === false ? 'Dado de baja' : 'La prenda está dada de baja'} />}
                    </td>
                    <td className="p-3 text-right tabular-nums">{mxn(precioDe(it, 4))}</td>
                    <td className="p-3 text-right tabular-nums">{mxn(precioDe(it, 14))}</td>
                    {esGerente && (
                      <td className="p-1 text-right">
                        <button
                          type="button"
                          onClick={() => setHoja({ tipo: 'articulo', id: it.id })}
                          aria-label={`Editar ${it.prenda}`}
                          title="Editar precio o dar de baja"
                          className="grid size-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-navy-700"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    )}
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

      <Hoja abierta={hoja?.tipo === 'escuela'} onCerrar={cerrar} titulo={hoja?.id ? 'Editar escuela' : 'Nueva escuela'}>
        {hoja?.tipo === 'escuela' && <FormEscuela key={hoja.id ?? 'nueva'} actual={escuelaEditada} onCerrar={cerrar} />}
      </Hoja>
      <Hoja abierta={hoja?.tipo === 'prenda'} onCerrar={cerrar} titulo={hoja?.id ? 'Editar prenda' : 'Nueva prenda'}>
        {hoja?.tipo === 'prenda' && <FormPrenda key={hoja.id ?? 'nueva'} actual={prendaEditada} onCerrar={cerrar} />}
      </Hoja>
      <Hoja
        abierta={hoja?.tipo === 'articulo'}
        onCerrar={cerrar}
        titulo={articuloEditado ? `Editar ${articuloEditado.prenda}` : 'Nuevo artículo'}
        subtitulo={<SubtituloEscuela />}
      >
        {hoja?.tipo === 'articulo' &&
          (articuloEditado ? (
            <EditarArticulo key={articuloEditado.id} item={articuloEditado} onCerrar={cerrar} />
          ) : (
            <NuevoArticulo onCerrar={cerrar} />
          ))}
      </Hoja>
    </div>
  )
}

/** Tarjeta del catálogo; con onEditar es un botón que abre el formulario */
function Tarjeta({
  onEditar,
  deBaja,
  etiqueta,
  ancha,
  children,
}: {
  onEditar?: () => void
  deBaja: boolean
  etiqueta: string
  ancha?: boolean
  children: ReactNode
}) {
  const clase = `relative rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm ${ancha ? 'block w-full' : 'inline-block'} ${
    deBaja ? 'opacity-60' : ''
  }`
  if (!onEditar) return <span className={clase}>{children}</span>
  return (
    <button type="button" onClick={onEditar} aria-label={etiqueta} className={`${clase} pr-9 hover:border-navy-300 hover:shadow`}>
      {children}
      <Pencil className="absolute top-3 right-3 size-4 text-slate-400" />
    </button>
  )
}

const DeBaja = ({ texto }: { texto: string }) => <span className="mt-0.5 block text-xs font-bold text-red-600">{texto}</span>

/** Activa / dada de baja */
function Estado({ activo, onCambio, si, no }: { activo: boolean; onCambio(v: boolean): void; si: string; no: string }) {
  return (
    <Campo etiqueta="Estado">
      <Segmentado
        opciones={[
          { valor: 'si', etiqueta: si },
          { valor: 'no', etiqueta: no },
        ]}
        valor={activo ? 'si' : 'no'}
        onCambio={(v) => onCambio(v === 'si')}
      />
    </Campo>
  )
}

const Nota = ({ children, aviso }: { children: ReactNode; aviso?: boolean }) => (
  <p className={`rounded-xl p-3 text-sm ${aviso ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-600'}`}>{children}</p>
)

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

function FormEscuela({ actual, onCerrar }: { actual?: (typeof ESCUELAS_CATALOGO)[number]; onCerrar(): void }) {
  const [nombre, setNombre] = useState(actual?.nombre ?? '')
  const [corto, setCorto] = useState(actual?.corto ?? '')
  // -1 = el color que ya tenía (si no es uno de la lista)
  const [color, setColor] = useState<number>(actual ? COLORES.findIndex((x) => x.chip === actual.chip) : ESCUELAS.length % COLORES.length)
  const [activa, setActiva] = useState(actual?.activa !== false)
  const { enviando, error, guardar } = useAlta(onCerrar)
  const c = COLORES[color] ?? { chip: actual?.chip ?? COLORES[0].chip, punto: actual?.punto ?? COLORES[0].punto }

  const enviar = () => {
    const nombreCorto = corto.trim() || nombre.trim()
    if (actual)
      return guardar(
        () => (!nombre.trim() ? 'Escribe el nombre de la escuela.' : null),
        () =>
          api.patch(`/escuelas/${encodeURIComponent(actual.id)}`, {
            nombre: nombre.trim(),
            corto: nombreCorto.slice(0, 40),
            chip: c.chip,
            punto: c.punto,
            activa,
          }),
        activa === (actual.activa !== false)
          ? `${nombreCorto} actualizada`
          : activa
            ? `${nombreCorto} activada`
            : `${nombreCorto} dada de baja`,
      )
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
    for (let i = 2; ESCUELAS_CATALOGO.some((e) => e.id === k); i++) k = `${base}${i}`
    return guardar(
      () => (!nombre.trim() ? 'Escribe el nombre de la escuela.' : null),
      () =>
        api.post('/escuelas', {
          clave: k,
          nombre: nombre.trim(),
          corto: nombreCorto.slice(0, 40),
          chip: c.chip,
          punto: c.punto,
          orden: ESCUELAS_CATALOGO.length + 1,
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
      {actual && (
        <>
          <Estado activo={activa} onCambio={setActiva} si="Activa" no="Dada de baja" />
          {!activa && actual.activa !== false && (
            <Nota aviso>
              Ya no aparecerá al elegir escuela ni al levantar pedidos. Sus pedidos, cobros e inventario se conservan y puedes volver a
              activarla cuando quieras. Solo se puede dar de baja si no tiene pedidos sin entregar o con saldo.
            </Nota>
          )}
        </>
      )}
      <Guardar enviando={enviando} error={error} onCerrar={onCerrar} />
    </form>
  )
}

function FormPrenda({ actual, onCerrar }: { actual?: (typeof PRENDAS_CATALOGO)[number]; onCerrar(): void }) {
  const [nombre, setNombre] = useState(actual?.nombre ?? '')
  const [aumento, setAumento] = useState(String(actual?.aumentoPorTalla ?? 10))
  const [activa, setActiva] = useState(actual?.activa !== false)
  const { enviando, error, guardar } = useAlta(onCerrar)
  const renombrada = !!actual && !!nombre.trim() && nombre.trim() !== actual.nombre

  const enviar = () => {
    const monto = Number.parseFloat(aumento)
    const validar = () =>
      !nombre.trim() ? 'Escribe el nombre de la prenda.' : !(monto >= 0) ? 'El aumento por talla debe ser 0 o más.' : null
    if (actual)
      return guardar(
        validar,
        () =>
          api.patch(`/prendas/${encodeURIComponent(actual.id)}`, {
            nombre: nombre.trim(),
            aumentoPorTalla: Math.round(monto * 100) / 100,
            activa,
          }),
        activa === (actual.activa !== false)
          ? `${nombre.trim()} actualizada`
          : activa
            ? `${nombre.trim()} activada`
            : `${nombre.trim()} dada de baja`,
      )
    const base = clave(nombre, 26)
    let k = base
    for (let i = 2; PRENDAS_CATALOGO.some((p) => p.id === k); i++) k = `${base}-${i}`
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
      <p className="text-xs text-slate-500">
        El precio de la talla 4 se fija en cada artículo; cada talla arriba suma este monto.
        {actual && ' Un aumento nuevo cambia el precio de los pedidos que se levanten de aquí en adelante, no el de los ya levantados.'}
      </p>
      {renombrada && <Nota>El nombre nuevo también se verá en los pedidos que ya tienen esta prenda.</Nota>}
      {actual && (
        <>
          <Estado activo={activa} onCambio={setActiva} si="Se vende" no="Dada de baja" />
          {!activa && actual.activa !== false && (
            <Nota aviso>
              Ya no se podrá vender en ninguna escuela ni comprar. Los pedidos que ya la tienen se entregan y cobran igual. Puedes volver a
              activarla cuando quieras.
            </Nota>
          )}
        </>
      )}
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

function EditarArticulo({ item, onCerrar }: { item: ItemInventario; onCerrar(): void }) {
  const [precio, setPrecio] = useState(String(item.precio))
  const [costo, setCosto] = useState(item.costo != null ? String(item.costo) : '')
  const [activo, setActivo] = useState(item.activo !== false)
  // Vacío = usa el mínimo de la tienda
  const [minimo, setMinimo] = useState(item.minimo != null ? String(item.minimo) : '')
  const { enviando, error, guardar } = useAlta(onCerrar)
  const piezas = piezasTotales(item)
  const monto = Number.parseFloat(precio)
  const aumento = precioDe(item, 6) - item.precio

  const enviar = () => {
    const c = costo.trim() ? Number.parseFloat(costo) : undefined
    const min = minimo.trim() ? (/^d{1,3}$/.test(minimo.trim()) ? Number(minimo.trim()) : Number.NaN) : null
    return guardar(
      () =>
        !(monto >= 0)
          ? 'Escribe el precio de la talla 4.'
          : c !== undefined && !(c >= 0)
            ? 'El costo debe ser 0 o más.'
            : Number.isNaN(min)
              ? 'El mínimo debe ser un número de piezas entre 0 y 999 (o déjalo vacío).'
              : null,
      () =>
        api.patch(`/inventario/${encodeURIComponent(item.id)}`, {
          precio: Math.round(monto * 100) / 100,
          ...(c !== undefined ? { costo: Math.round(c * 100) / 100 } : {}),
          activo,
          minimo: min,
        }),
      activo === (item.activo !== false)
        ? `${item.prenda} actualizada`
        : activo
          ? `${item.prenda} activada`
          : `${item.prenda} dada de baja`,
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
      <Campo etiqueta="Precio de la talla 4">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          className={claseInput}
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
          autoFocus
        />
      </Campo>
      {monto >= 0 && (
        <p className="text-xs text-slate-500">
          Talla 14: {mxn(monto + aumento * 5)} (+{mxn(aumento)} por talla; el aumento se cambia en la prenda)
        </p>
      )}
      <Campo etiqueta="Costo por pieza (opcional)">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          className={claseInput}
          value={costo}
          onChange={(e) => setCosto(e.target.value)}
          placeholder="Se actualiza con cada compra"
        />
      </Campo>
      <Nota>Los precios nuevos aplican a los pedidos que se levanten de aquí en adelante; los ya levantados conservan su precio.</Nota>
      <Campo etiqueta="Avisar “por resurtir” con (piezas libres por talla)">
        <input
          inputMode="numeric"
          maxLength={3}
          className={claseInput}
          value={minimo}
          onChange={(e) => setMinimo(e.target.value)}
          placeholder={`Vacío = el de la tienda (${AVISO_INVENTARIO.minimo})`}
        />
      </Campo>
      <Estado activo={activo} onCambio={setActivo} si="Se vende" no="Dado de baja" />
      {!activo && item.activo !== false && (
        <Nota aviso>
          Ya no aparecerá en pedidos, compras ni en Inventario.
          {piezas > 0 && ` Todavía hay ${piezas} pieza${piezas === 1 ? '' : 's'} en existencia.`} Puedes volver a activarlo cuando quieras.
        </Nota>
      )}
      <Guardar enviando={enviando} error={error} onCerrar={onCerrar} />
    </form>
  )
}
