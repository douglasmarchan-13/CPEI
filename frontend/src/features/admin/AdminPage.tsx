import { Building2, KeyRound, LogOut, Plus, Power, Shield, UserCheck, UserPlus, UserX } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth, type UsuarioSesion } from '../../auth/sesion'
import { errorPasswordManual, type ModoPassword } from '../../auth/validacion'
import { ContrasenaTemporal, ElegirPassword, InvitacionEnviada } from '../../components/Credenciales'
import { Hoja } from '../../components/Hoja'
import { Campo, Segmentado, Vacio, claseInput } from '../../components/ui'
import { api, textoError } from '../../services/api'
import { useAviso } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { fFecha, iniciales } from '../../utils/formato'

interface EmpresaAdmin {
  id: string
  nombre: string
  direccion: string
  telefono: string
  rfc: string
  zonaHoraria: string
  activa: boolean
  creadoEn: string
  usuarios: number
  vendedores: number
  pedidos: number
  gerentes: UsuarioSesion[]
}

interface Credencial {
  email: string
  password: string
  nombre?: string
}

type HojaAdmin = null | { tipo: 'empresa' } | { tipo: 'gerente'; empresa: EmpresaAdmin } | { tipo: 'restablecer'; gerente: UsuarioSesion }

/**
 * Panel del super admin: separado de la operación de ventas.
 * Crea empresas con su gerente inicial, agrega gerentes, restablece sus contraseñas
 * y activa/desactiva empresas.
 */
export function AdminPage() {
  const { usuario, cerrarSesion } = useAuth()
  const { avisar } = useAviso()
  const [empresas, setEmpresas] = useState<EmpresaAdmin[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hoja, setHoja] = useState<HojaAdmin>(null)

  const cargar = useCallback(async () => {
    try {
      setEmpresas(await api.get<EmpresaAdmin[]>('/admin/empresas'))
      setError(null)
    } catch (e) {
      setError(textoError(e, 'No se pudieron cargar las empresas'))
    }
  }, [])
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0)
    return () => clearTimeout(t)
  }, [cargar])

  const activarEmpresa = async (e: EmpresaAdmin) => {
    if (e.activa && !window.confirm(`¿Desactivar ${e.nombre}? Nadie de esa empresa podrá entrar (los datos se conservan).`)) return
    try {
      await api.patch(`/admin/empresas/${e.id}`, { activa: !e.activa })
      avisar(e.activa ? `${e.nombre} desactivada` : `${e.nombre} activada`)
      await cargar()
    } catch (err) {
      avisar(textoError(err), 'alerta')
    }
  }

  const activarGerente = async (g: UsuarioSesion) => {
    if (g.activo && !window.confirm(`¿Desactivar a ${g.nombre}? Ya no podrá entrar.`)) return
    try {
      await api.patch(`/admin/usuarios/${g.id}`, { activo: !g.activo })
      avisar(g.activo ? `${g.nombre} desactivado` : `${g.nombre} activado`)
      await cargar()
    } catch (err) {
      avisar(textoError(err), 'alerta')
    }
  }

  const activas = empresas?.filter((e) => e.activa).length ?? 0

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="bg-navy-800 text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 md:px-6">
          <span className="grid size-11 place-items-center rounded-xl bg-white/15">
            <Shield className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight font-extrabold">Administración CPEI</p>
            <p className="truncate text-xs text-navy-200">Empresas y gerentes · {usuario?.email}</p>
          </div>
          <Link
            to="/cambiar-password"
            className="hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-navy-100 hover:bg-white/10 sm:flex"
          >
            <KeyRound className="size-4" /> Cambiar contraseña
          </Link>
          <button
            type="button"
            onClick={() => window.confirm('¿Cerrar sesión?') && cerrarSesion()}
            className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-navy-100 hover:bg-white/10"
          >
            <LogOut className="size-4" /> Salir
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <h1 className="text-2xl font-extrabold text-slate-900">Empresas</h1>
            <p className="text-sm text-slate-500">{empresas ? `${activas} activas de ${empresas.length}` : 'Cargando…'}</p>
          </div>
          <button
            type="button"
            onClick={() => setHoja({ tipo: 'empresa' })}
            className="flex h-12 items-center gap-2 rounded-2xl bg-navy-700 px-4 font-bold text-white hover:bg-navy-800"
          >
            <Plus className="size-5" /> Nueva empresa
          </button>
        </div>

        {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
        {empresas?.length === 0 && <Vacio icono={Building2} titulo="Sin empresas" texto="Crea la primera empresa y su gerente." />}

        <ul className="grid gap-4 lg:grid-cols-2">
          {empresas?.map((e) => (
            <li key={e.id} className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${e.activa ? '' : 'opacity-70'}`}>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy-100 text-navy-800">
                  <Building2 className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-extrabold text-slate-900">{e.nombre}</p>
                  <p className="text-xs text-slate-500">
                    {e.usuarios} usuarios · {e.vendedores} vendedores · {e.pedidos} pedidos · desde {fFecha(e.creadoEn)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${e.activa ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}
                >
                  {e.activa ? 'Activa' : 'Desactivada'}
                </span>
              </div>

              <p className="mt-4 text-xs font-bold tracking-wide text-slate-500 uppercase">Gerentes</p>
              <ul className="mt-1 divide-y divide-slate-100">
                {e.gerentes.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {iniciales(g.nombre)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {g.nombre} {!g.activo && <span className="text-xs text-slate-400">(desactivado)</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {g.email}
                        {g.debeCambiarPassword ? ' · contraseña temporal' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHoja({ tipo: 'restablecer', gerente: g })}
                      disabled={!g.activo}
                      title="Restablecer contraseña"
                      className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <KeyRound className="size-4" /> Contraseña
                    </button>
                    <button
                      type="button"
                      onClick={() => void activarGerente(g)}
                      title={g.activo ? 'Desactivar' : 'Activar'}
                      className={`grid size-9 place-items-center rounded-lg ${g.activo ? 'text-red-700 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'}`}
                    >
                      {g.activo ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
                    </button>
                  </li>
                ))}
                {!e.gerentes.length && <li className="py-2 text-sm text-slate-500">Sin gerentes</li>}
              </ul>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setHoja({ tipo: 'gerente', empresa: e })}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-sm font-bold text-slate-700 hover:bg-slate-200"
                >
                  <UserPlus className="size-4" /> Agregar gerente
                </button>
                <button
                  type="button"
                  onClick={() => void activarEmpresa(e)}
                  className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ${
                    e.activa ? 'text-red-700 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  <Power className="size-4" /> {e.activa ? 'Desactivar empresa' : 'Activar empresa'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>

      <Hoja
        abierta={hoja?.tipo === 'empresa'}
        onCerrar={() => setHoja(null)}
        titulo="Nueva empresa"
        subtitulo="Con su gerente inicial."
        ancho="lg"
      >
        {hoja?.tipo === 'empresa' && <NuevaEmpresa onListo={cargar} onCerrar={() => setHoja(null)} />}
      </Hoja>
      <Hoja
        abierta={hoja?.tipo === 'gerente'}
        onCerrar={() => setHoja(null)}
        titulo="Agregar gerente"
        subtitulo={hoja?.tipo === 'gerente' ? hoja.empresa.nombre : undefined}
      >
        {hoja?.tipo === 'gerente' && <NuevoGerente empresa={hoja.empresa} onListo={cargar} onCerrar={() => setHoja(null)} />}
      </Hoja>
      <Hoja
        abierta={hoja?.tipo === 'restablecer'}
        onCerrar={() => setHoja(null)}
        titulo="Restablecer contraseña"
        subtitulo={hoja?.tipo === 'restablecer' ? hoja.gerente.nombre : undefined}
      >
        {hoja?.tipo === 'restablecer' && <RestablecerGerente gerente={hoja.gerente} onListo={cargar} onCerrar={() => setHoja(null)} />}
      </Hoja>
    </div>
  )
}

function Botones({ enviando, texto, onCerrar }: { enviando: boolean; texto: string; onCerrar(): void }) {
  return (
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
        {enviando ? 'Guardando…' : texto}
      </button>
    </div>
  )
}

/** correo = le llega una invitación y él elige nombre y contraseña; clave = se le da una contraseña temporal */
type ModoAlta = 'correo' | 'clave'

interface Alta {
  modo: ModoAlta
  nombre: string
  email: string
  modoPassword: ModoPassword
  password: string
}

const altaInicial: Alta = { modo: 'correo', nombre: '', email: '', modoPassword: 'generar', password: '' }

/** Respuesta de la API al dar de alta un gerente (por correo o con clave) */
type RespuestaAlta =
  | { modo: 'clave'; gerente: UsuarioSesion; password: string }
  | { modo: 'correo'; invitacion: { email: string }; token: string; correoEnviado: boolean }

type ResultadoAlta = { modo: 'clave'; credencial: Credencial } | { modo: 'correo'; email: string; enlace: string; correoEnviado: boolean }

const aResultado = (r: RespuestaAlta): ResultadoAlta =>
  r.modo === 'clave'
    ? { modo: 'clave', credencial: { email: r.gerente.email, password: r.password, nombre: r.gerente.nombre } }
    : {
        modo: 'correo',
        email: r.invitacion.email,
        enlace: `${window.location.origin}/invitacion/${r.token}`,
        correoEnviado: r.correoEnviado,
      }

const errorAlta = (a: Alta) =>
  !a.email.includes('@')
    ? 'Escribe un correo válido para el gerente.'
    : a.modo === 'clave' && !a.nombre.trim()
      ? 'Escribe el nombre del gerente.'
      : a.modo === 'clave'
        ? errorPasswordManual(a.modoPassword, a.password)
        : null

const cuerpoAlta = (a: Alta) =>
  a.modo === 'correo'
    ? { modo: 'correo', email: a.email.trim() }
    : { modo: 'clave', nombre: a.nombre.trim(), email: a.email.trim(), ...(a.modoPassword === 'escribir' ? { password: a.password } : {}) }

function Resultado({ texto, resultado, onCerrar }: { texto: string; resultado: ResultadoAlta; onCerrar(): void }) {
  return (
    <>
      {resultado.modo === 'clave' ? (
        <>
          <p className="mb-3 text-sm text-slate-600">{texto} Pásale al gerente sus datos de acceso:</p>
          <ContrasenaTemporal {...resultado.credencial} />
        </>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-600">{texto}</p>
          <InvitacionEnviada enlace={resultado.enlace} email={resultado.email} correoEnviado={resultado.correoEnviado} />
        </>
      )}
      <button
        type="button"
        onClick={onCerrar}
        className="mt-5 h-14 w-full rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800"
      >
        Listo
      </button>
    </>
  )
}

/** Datos del gerente: por correo (invitación) o con clave temporal. Lo comparten "nueva empresa" y "agregar gerente". */
function CamposGerente({ alta, setAlta }: { alta: Alta; setAlta(a: Alta): void }) {
  const cambiar = (p: Partial<Alta>) => setAlta({ ...alta, ...p })
  return (
    <>
      <div>
        <span className="mb-1.5 block text-sm font-bold text-slate-700">¿Cómo se da de alta?</span>
        <Segmentado<ModoAlta>
          opciones={[
            { valor: 'correo', etiqueta: 'Por correo' },
            { valor: 'clave', etiqueta: 'Con clave' },
          ]}
          valor={alta.modo}
          onCambio={(modo) => cambiar({ modo })}
        />
        <p className="mt-2 text-xs text-slate-500">
          {alta.modo === 'correo'
            ? 'Le llega una invitación por correo y él mismo escribe su nombre y elige su contraseña.'
            : 'Tú escribes su nombre y le das una contraseña temporal; la cambiará al entrar.'}
        </p>
      </div>
      <Campo etiqueta="Correo del gerente (con este entra)">
        <input
          type="email"
          className={claseInput}
          value={alta.email}
          onChange={(e) => cambiar({ email: e.target.value })}
          autoComplete="off"
        />
      </Campo>
      {alta.modo === 'clave' && (
        <>
          <Campo etiqueta="Nombre del gerente">
            <input className={claseInput} value={alta.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
          </Campo>
          <ElegirPassword
            modo={alta.modoPassword}
            onModo={(modoPassword) => cambiar({ modoPassword })}
            password={alta.password}
            onPassword={(password) => cambiar({ password })}
          />
        </>
      )}
    </>
  )
}

function NuevaEmpresa({ onListo, onCerrar }: { onListo(): Promise<void>; onCerrar(): void }) {
  const [empresa, setEmpresa] = useState({ nombre: '', direccion: '', telefono: '', rfc: '' })
  const [prendasBase, setPrendasBase] = useState(true)
  const [alta, setAlta] = useState<Alta>(altaInicial)
  const [error, setError] = useState<string | null>(null)
  const [creada, setCreada] = useState<{ empresa: string; resultado: ResultadoAlta } | null>(null)
  const { enviando, enviar } = useEnvio()

  if (creada) return <Resultado texto={`${creada.empresa} quedó creada.`} resultado={creada.resultado} onCerrar={onCerrar} />

  const guardar = () =>
    enviar(async () => {
      const err = !empresa.nombre.trim() ? 'Escribe el nombre de la empresa.' : errorAlta(alta)
      setError(err)
      if (err) return
      try {
        const r = await api.post<RespuestaAlta & { empresa: { nombre: string } }>('/admin/empresas', {
          nombre: empresa.nombre.trim(),
          direccion: empresa.direccion.trim(),
          telefono: empresa.telefono.trim(),
          rfc: empresa.rfc.trim(),
          zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City',
          prendasBase,
          gerente: cuerpoAlta(alta),
        })
        setCreada({ empresa: r.empresa.nombre, resultado: aResultado(r) })
        await onListo()
      } catch (e) {
        setError(textoError(e, 'No se pudo crear la empresa'))
      }
    })

  const campo = (k: keyof typeof empresa, etiqueta: string, placeholder = '') => (
    <Campo etiqueta={etiqueta}>
      <input
        className={claseInput}
        value={empresa[k]}
        onChange={(e) => setEmpresa({ ...empresa, [k]: e.target.value })}
        placeholder={placeholder}
      />
    </Campo>
  )

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void guardar()
      }}
    >
      <h3 className="font-extrabold text-slate-900">Empresa</h3>
      <div className="grid gap-4 md:grid-cols-2">
        {campo('nombre', 'Nombre de la tienda', 'Uniformes del Centro')}
        {campo('telefono', 'Teléfono (sale en el ticket)')}
        {campo('direccion', 'Dirección (sale en el ticket)')}
        {campo('rfc', 'RFC')}
      </div>
      <label className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
        <input type="checkbox" className="size-5" checked={prendasBase} onChange={(e) => setPrendasBase(e.target.checked)} />
        Cargar las prendas básicas (polo, suéter, falda, pantalones y pants) para empezar más rápido
      </label>
      <h3 className="pt-2 font-extrabold text-slate-900">Gerente inicial</h3>
      <CamposGerente alta={alta} setAlta={setAlta} />
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Botones enviando={enviando} texto="Crear empresa" onCerrar={onCerrar} />
    </form>
  )
}

function NuevoGerente({ empresa, onListo, onCerrar }: { empresa: EmpresaAdmin; onListo(): Promise<void>; onCerrar(): void }) {
  const [alta, setAlta] = useState<Alta>(altaInicial)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoAlta | null>(null)
  const { enviando, enviar } = useEnvio()

  if (resultado) {
    const texto =
      resultado.modo === 'clave'
        ? `${resultado.credencial.nombre} ya es gerente de ${empresa.nombre}.`
        : `Invitación para gerente de ${empresa.nombre}.`
    return <Resultado texto={texto} resultado={resultado} onCerrar={onCerrar} />
  }

  const guardar = () =>
    enviar(async () => {
      const err = errorAlta(alta)
      setError(err)
      if (err) return
      try {
        const r = await api.post<RespuestaAlta>(`/admin/empresas/${empresa.id}/gerentes`, cuerpoAlta(alta))
        setResultado(aResultado(r))
        await onListo()
      } catch (e) {
        setError(textoError(e, 'No se pudo agregar el gerente'))
      }
    })

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void guardar()
      }}
    >
      <CamposGerente alta={alta} setAlta={setAlta} />
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Botones enviando={enviando} texto={alta.modo === 'correo' ? 'Enviar invitación' : 'Agregar gerente'} onCerrar={onCerrar} />
    </form>
  )
}

function RestablecerGerente({ gerente, onListo, onCerrar }: { gerente: UsuarioSesion; onListo(): Promise<void>; onCerrar(): void }) {
  const [modo, setModo] = useState<ModoPassword>('generar')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [nueva, setNueva] = useState<string | null>(null)
  const { enviando, enviar } = useEnvio()

  if (nueva) {
    return (
      <Resultado
        texto="Se cerraron sus sesiones abiertas. Al entrar le pedirá elegir otra."
        resultado={{ modo: 'clave', credencial: { email: gerente.email, password: nueva, nombre: gerente.nombre } }}
        onCerrar={onCerrar}
      />
    )
  }

  const guardar = () =>
    enviar(async () => {
      const err = errorPasswordManual(modo, password)
      setError(err)
      if (err) return
      try {
        const r = await api.post<{ password: string }>(
          `/admin/usuarios/${gerente.id}/restablecer-password`,
          modo === 'escribir' ? { password } : {},
        )
        setNueva(r.password)
        await onListo()
      } catch (e) {
        setError(textoError(e, 'No se pudo restablecer la contraseña'))
      }
    })

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void guardar()
      }}
    >
      <p className="text-sm text-slate-600">
        Nueva contraseña para <b>{gerente.email}</b>. La actual deja de funcionar y se cierran sus sesiones.
      </p>
      <ElegirPassword modo={modo} onModo={setModo} password={password} onPassword={setPassword} />
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Botones enviando={enviando} texto="Restablecer" onCerrar={onCerrar} />
    </form>
  )
}
