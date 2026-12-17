import { ArrowLeft, Building2, ChevronRight, Landmark, Lock, Plus, Save, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuth } from '../../auth/sesion'
import { Hoja } from '../../components/Hoja'
import { Campo, claseInput } from '../../components/ui'
import { bancoDeClabe, errorClabe } from '../../domain/clabe'
import { deudaPorProveedor } from '../../domain/proveedores'
import type { Proveedor } from '../../domain/tipos'
import { api, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { fClabe, fTel, mxn, normalizar, soloDigitos } from '../../utils/formato'

type Vista = { tipo: 'lista' } | { tipo: 'editar'; proveedor: Proveedor | null }

/**
 * Directorio de proveedores de la empresa: contacto y datos para transferir.
 * Todos lo consultan; solo el gerente da de alta y edita (incluye la CLABE a la que se paga).
 */
export function DirectorioProveedoresHoja({ abierta, onCerrar }: { abierta: boolean; onCerrar(): void }) {
  const [vista, setVista] = useState<Vista>({ tipo: 'lista' })
  const cerrar = () => {
    setVista({ tipo: 'lista' })
    onCerrar()
  }
  const editando = vista.tipo === 'editar'
  return (
    <Hoja
      abierta={abierta}
      onCerrar={cerrar}
      ancho="lg"
      titulo={editando ? (vista.proveedor ? `Editar ${vista.proveedor.nombre}` : 'Nuevo proveedor') : 'Directorio de proveedores'}
    >
      {abierta &&
        (editando ? (
          <Formulario key={vista.proveedor?.id ?? 'nuevo'} proveedor={vista.proveedor} onVolver={() => setVista({ tipo: 'lista' })} />
        ) : (
          <Lista onEditar={(p) => setVista({ tipo: 'editar', proveedor: p })} />
        ))}
    </Hoja>
  )
}

function Lista({ onEditar }: { onEditar(p: Proveedor | null): void }) {
  const { datos } = useDatos()
  const { usuario } = useAuth()
  const esGerente = usuario?.rol === 'gerente'
  const [busqueda, setBusqueda] = useState('')
  const [verInactivos, setVerInactivos] = useState(false)

  const catalogo = datos.catalogo?.proveedores ?? []
  const deuda = useMemo(() => deudaPorProveedor(datos.proveedores), [datos.proveedores])
  const inactivos = catalogo.filter((p) => !p.activo).length
  const q = normalizar(busqueda.trim())
  const lista = catalogo
    .filter((p) => verInactivos || p.activo)
    .filter((p) => !q || normalizar([p.nombre, p.contacto, p.ciudad, p.rfc].filter(Boolean).join(' ')).includes(q))

  return (
    <div className="space-y-3">
      {!esGerente && (
        <p className="flex gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          <Lock className="size-4 shrink-0" /> Solo el gerente da de alta proveedores y cambia sus datos de pago.
        </p>
      )}
      <div className="flex gap-2">
        <label className="relative block flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar proveedor, ciudad o RFC…"
            className={`${claseInput} pl-10`}
          />
        </label>
        {esGerente && (
          <button
            type="button"
            onClick={() => onEditar(null)}
            className="flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-navy-700 px-4 font-bold text-white hover:bg-navy-800"
          >
            <Plus className="size-5" /> Nuevo
          </button>
        )}
      </div>

      {lista.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {catalogo.length ? 'Ningún proveedor coincide con la búsqueda.' : 'Todavía no hay proveedores registrados.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {lista.map((p) => {
            const d = deuda.get(p.nombre)
            const contenido = (
              <>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
                  <Building2 className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-slate-900">
                    {p.nombre}
                    {!p.activo && <span className="ml-2 text-xs font-semibold text-slate-400">Inactivo</span>}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {[p.contacto, p.tel && fTel(p.tel), p.ciudad].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
                  </span>
                  <span className={`block text-xs ${p.clabe ? 'text-slate-500' : 'font-semibold text-amber-700'}`}>
                    {p.clabe ? `${p.banco ?? 'CLABE'} · ${fClabe(p.clabe)}` : 'Sin CLABE para transferir'}
                  </span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  {d?.pendiente ? <span className="block font-bold text-red-600">Debes {mxn(d.pendiente)}</span> : null}
                  {d && <span className="block text-slate-500">{d.cuentas} cuentas</span>}
                </span>
                {esGerente && <ChevronRight className="size-5 shrink-0 text-slate-300" />}
              </>
            )
            return (
              <li key={p.id}>
                {esGerente ? (
                  <button
                    type="button"
                    onClick={() => onEditar(p)}
                    className="flex w-full items-center gap-3 p-3 text-left hover:bg-slate-50"
                  >
                    {contenido}
                  </button>
                ) : (
                  <div className="flex items-center gap-3 p-3">{contenido}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {inactivos > 0 && (
        <button type="button" onClick={() => setVerInactivos((v) => !v)} className="text-sm font-semibold text-navy-700 hover:underline">
          {verInactivos ? 'Ocultar inactivos' : `Ver ${inactivos} inactivos`}
        </button>
      )}
    </div>
  )
}

function Formulario({ proveedor: p, onVolver }: { proveedor: Proveedor | null; onVolver(): void }) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()

  const [nombre, setNombre] = useState(p?.nombre ?? '')
  const [contacto, setContacto] = useState(p?.contacto ?? '')
  const [tel, setTel] = useState(p?.tel ?? '')
  const [ciudad, setCiudad] = useState(p?.ciudad ?? '')
  const [rfc, setRfc] = useState(p?.rfc ?? '')
  const [banco, setBanco] = useState(p?.banco ?? '')
  const [clabe, setClabe] = useState(p?.clabe ?? '')
  const [credito, setCredito] = useState(p?.credito ?? '')
  const [activo, setActivo] = useState(p?.activo ?? true)
  const [error, setError] = useState('')

  const clabeLimpia = soloDigitos(clabe)
  const telLimpio = soloDigitos(tel)
  const avisoClabe = errorClabe(clabeLimpia)
  const bancoSugerido = clabeLimpia.length === 18 && !avisoClabe ? bancoDeClabe(clabeLimpia) : undefined
  const cambioClabe = !!p?.clabe && clabeLimpia !== p.clabe

  const guardar = () => {
    const err = !nombre.trim()
      ? 'Escribe el nombre del proveedor.'
      : telLimpio && telLimpio.length !== 10
        ? 'El teléfono debe tener 10 dígitos.'
        : avisoClabe
          ? `CLABE: ${avisoClabe}`
          : ''
    setError(err)
    if (err) return
    const cuerpo = {
      nombre: nombre.trim(),
      contacto: contacto.trim(),
      tel: telLimpio,
      ciudad: ciudad.trim(),
      rfc: rfc.replace(/\s/g, '').toUpperCase(),
      banco: banco.trim() || bancoSugerido || '',
      clabe: clabeLimpia,
      credito: credito.trim(),
      ...(p ? { activo } : {}),
    }
    void enviar(async () => {
      try {
        await ejecutar(() => (p ? api.patch(`/proveedores/${p.id}`, cuerpo) : api.post('/proveedores', cuerpo)))
      } catch (e) {
        setError(textoError(e, 'No se pudo guardar el proveedor'))
        return
      }
      avisar(p ? `Datos de ${cuerpo.nombre} actualizados` : `Proveedor ${cuerpo.nombre} agregado`)
      onVolver()
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        guardar()
      }}
    >
      <button type="button" onClick={onVolver} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-navy-700">
        <ArrowLeft className="size-4" /> Volver al directorio
      </button>

      <div className="space-y-3">
        <Campo etiqueta="Nombre o razón social">
          <input className={claseInput} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={150} autoFocus={!p} />
        </Campo>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Persona de contacto">
            <input className={claseInput} value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder="Opcional" />
          </Campo>
          <Campo etiqueta="Teléfono / WhatsApp (10 dígitos)">
            <input
              className={claseInput}
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={tel}
              onChange={(e) => setTel(e.target.value)}
              placeholder="Opcional"
            />
          </Campo>
          <Campo etiqueta="Ciudad">
            <input className={claseInput} value={ciudad} onChange={(e) => setCiudad(e.target.value)} placeholder="Opcional" />
          </Campo>
          <Campo etiqueta="Crédito que te da">
            <input className={claseInput} value={credito} onChange={(e) => setCredito(e.target.value)} placeholder="Ej. 30 días" />
          </Campo>
        </div>

        <fieldset className="space-y-3 rounded-2xl border border-slate-200 p-3">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-slate-700">
            <Landmark className="size-4" /> Datos para transferir
          </legend>
          <Campo etiqueta="CLABE interbancaria (18 dígitos)">
            <input
              className={`${claseInput} font-mono tracking-wide`}
              inputMode="numeric"
              maxLength={22}
              value={clabe}
              onChange={(e) => setClabe(e.target.value)}
              placeholder="Opcional"
            />
          </Campo>
          {avisoClabe && clabeLimpia.length >= 18 && <p className="text-sm font-semibold text-red-600">{avisoClabe}</p>}
          {avisoClabe && clabeLimpia.length < 18 && <p className="text-xs text-slate-500">{avisoClabe}</p>}
          {cambioClabe && !avisoClabe && (
            <p className="rounded-xl bg-amber-50 p-2 text-xs font-semibold text-amber-900">
              Vas a cambiar la CLABE a la que se paga. Confírmala con el proveedor por teléfono antes de guardar.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Banco">
              <input
                className={claseInput}
                value={banco}
                onChange={(e) => setBanco(e.target.value)}
                placeholder={bancoSugerido ? `${bancoSugerido} (según la CLABE)` : 'Opcional'}
              />
            </Campo>
            <Campo etiqueta="RFC">
              <input
                className={`${claseInput} uppercase`}
                value={rfc}
                onChange={(e) => setRfc(e.target.value)}
                maxLength={15}
                placeholder="Opcional"
              />
            </Campo>
          </div>
        </fieldset>

        {p && (
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3">
            <input type="checkbox" className="size-5" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
            <span className="text-sm">
              <b className="block text-slate-800">Activo</b>
              <span className="text-slate-500">
                Si lo desactivas ya no aparece al capturar cuentas o compras; sus cuentas se conservan.
              </span>
            </span>
          </label>
        )}
      </div>

      {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={enviando}
        className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:opacity-40"
      >
        <Save className="size-5" />
        {p ? 'Guardar cambios' : 'Agregar proveedor'}
      </button>
    </form>
  )
}
