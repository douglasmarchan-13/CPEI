import { KeyRound, Mail, MailX, Plus, Send, UserCheck, UserX, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { NOMBRE_ROL, useAuth, type RolEmpresa, type UsuarioSesion } from '../../auth/sesion'
import { errorPasswordManual, type ModoPassword } from '../../auth/validacion'
import { ContrasenaTemporal, ElegirPassword, InvitacionEnviada } from '../../components/Credenciales'
import { Hoja } from '../../components/Hoja'
import { Campo, Segmentado, Vacio, claseInput } from '../../components/ui'
import { api, textoError } from '../../services/api'
import { useAviso } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { fFecha, iniciales } from '../../utils/formato'

interface Invitacion {
  id: string
  email: string
  rol: RolEmpresa
  estado: 'pendiente' | 'aceptada' | 'revocada' | 'vencida'
  invitadoPor: string | null
  expiraEn: string
  creadoEn: string
}

interface Credencial {
  email: string
  password: string
  nombre?: string
}

const ROLES: { valor: RolEmpresa; etiqueta: string }[] = [
  { valor: 'vendedor', etiqueta: 'Vendedor' },
  { valor: 'gerente', etiqueta: 'Gerente' },
]

const enlaceDe = (token: string) => `${window.location.origin}/invitacion/${token}`

/** Gerentes y vendedores de la tienda. Solo el gerente entra aquí. */
export function UsuariosPage() {
  const { usuario: yo } = useAuth()
  const { avisar } = useAviso()
  const [usuarios, setUsuarios] = useState<UsuarioSesion[] | null>(null)
  const [invitaciones, setInvitaciones] = useState<Invitacion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [hoja, setHoja] = useState<null | 'nuevo' | 'invitar' | { restablecer: UsuarioSesion }>(null)

  const cargar = useCallback(async () => {
    try {
      const [us, inv] = await Promise.all([api.get<UsuarioSesion[]>('/usuarios'), api.get<Invitacion[]>('/invitaciones')])
      setUsuarios(us)
      setInvitaciones(inv)
      setError(null)
    } catch (e) {
      setError(textoError(e, 'No se pudieron cargar los usuarios'))
    }
  }, [])
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0)
    return () => clearTimeout(t)
  }, [cargar])

  const cambiar = async (u: UsuarioSesion, cambios: { rol?: RolEmpresa; activo?: boolean }, mensaje: string) => {
    try {
      await api.patch(`/usuarios/${u.id}`, cambios)
      avisar(mensaje)
      await cargar()
    } catch (e) {
      avisar(textoError(e), 'alerta')
    }
  }

  const revocar = async (i: Invitacion) => {
    if (!window.confirm(`¿Cancelar la invitación de ${i.email}? El enlace dejará de funcionar.`)) return
    try {
      await api.delete(`/invitaciones/${i.id}`)
      avisar('Invitación cancelada')
      await cargar()
    } catch (e) {
      avisar(textoError(e), 'alerta')
    }
  }

  const pendientes = invitaciones.filter((i) => i.estado === 'pendiente')
  const activos = usuarios?.filter((u) => u.activo).length ?? 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 text-sm text-slate-500">
          {usuarios ? `${activos} ${activos === 1 ? 'usuario activo' : 'usuarios activos'}` : 'Cargando…'} · Todos ven los pedidos y
          clientes de la tienda; solo los gerentes ven el dashboard y los usuarios, y cambian el catálogo y los datos de la tienda.
        </p>
        <button
          type="button"
          onClick={() => setHoja('invitar')}
          className="flex h-12 items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 font-bold text-slate-700 hover:bg-slate-50"
        >
          <Send className="size-4" /> Invitar
        </button>
        <button
          type="button"
          onClick={() => setHoja('nuevo')}
          className="flex h-12 items-center gap-2 rounded-2xl bg-navy-700 px-4 font-bold text-white hover:bg-navy-800"
        >
          <Plus className="size-5" /> Nuevo usuario
        </button>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

      {usuarios && usuarios.length === 0 && <Vacio icono={Users} titulo="Sin usuarios" texto="Agrega a tus vendedores." />}

      <ul className="grid gap-3 lg:grid-cols-2">
        {usuarios?.map((u) => {
          const soyYo = u.id === yo?.id
          return (
            <li key={u.id} className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${u.activo ? '' : 'opacity-60'}`}>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-navy-100 font-bold text-navy-800">
                  {iniciales(u.nombre)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900">
                    {u.nombre} {soyYo && <span className="text-sm font-semibold text-slate-400">(tú)</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{u.email}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
                    <span
                      className={`rounded-full px-2.5 py-1 ${u.rol === 'gerente' ? 'bg-navy-100 text-navy-800' : 'bg-slate-100 text-slate-700'}`}
                    >
                      {NOMBRE_ROL[u.rol]}
                    </span>
                    {!u.activo && <span className="rounded-full bg-slate-200 px-2.5 py-1 text-slate-700">Desactivado</span>}
                    {u.activo && u.debeCambiarPassword && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">Contraseña temporal</span>
                    )}
                    <span className="px-1 py-1 text-slate-400">
                      {u.ultimoAcceso ? `Último acceso ${fFecha(u.ultimoAcceso)}` : 'Nunca ha entrado'}
                    </span>
                  </div>
                </div>
              </div>
              {!soyYo && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setHoja({ restablecer: u })}
                    disabled={!u.activo}
                    className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-sm font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                  >
                    <KeyRound className="size-4" /> Restablecer contraseña
                  </button>
                  <select
                    aria-label={`Rol de ${u.nombre}`}
                    value={u.rol}
                    onChange={(e) => {
                      const rol = e.target.value as RolEmpresa
                      if (window.confirm(`¿Cambiar a ${u.nombre} a ${NOMBRE_ROL[rol]}?`))
                        void cambiar(u, { rol }, `${u.nombre} ahora es ${NOMBRE_ROL[rol]}`)
                    }}
                    className="h-10 rounded-xl border-2 border-slate-200 bg-white px-2 text-sm font-semibold text-slate-700"
                  >
                    {ROLES.map((r) => (
                      <option key={r.valor} value={r.valor}>
                        {r.etiqueta}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (u.activo && !window.confirm(`¿Desactivar a ${u.nombre}? Ya no podrá entrar (sus ventas se conservan).`)) return
                      void cambiar(u, { activo: !u.activo }, u.activo ? `${u.nombre} desactivado` : `${u.nombre} activado`)
                    }}
                    className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ${
                      u.activo ? 'text-red-700 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {u.activo ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
                    {u.activo ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {pendientes.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Invitaciones pendientes</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {pendientes.map((i) => (
              <li key={i.id} className="flex items-center gap-3 p-3">
                <Mail className="size-5 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-800">{i.email}</p>
                  <p className="text-xs text-slate-500">
                    {NOMBRE_ROL[i.rol]} · vence {fFecha(i.expiraEn)}
                    {i.invitadoPor ? ` · invitó ${i.invitadoPor}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void revocar(i)}
                  className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-red-700 hover:bg-red-50"
                >
                  <MailX className="size-4" /> Cancelar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Hoja abierta={hoja === 'nuevo'} onCerrar={() => setHoja(null)} titulo="Nuevo usuario" subtitulo="Queda en tu misma tienda.">
        {hoja === 'nuevo' && <NuevoUsuario onListo={cargar} onCerrar={() => setHoja(null)} />}
      </Hoja>
      <Hoja
        abierta={hoja === 'invitar'}
        onCerrar={() => setHoja(null)}
        titulo="Invitar por correo"
        subtitulo="La persona elige su nombre y contraseña."
      >
        {hoja === 'invitar' && <Invitar onListo={cargar} onCerrar={() => setHoja(null)} />}
      </Hoja>
      <Hoja
        abierta={typeof hoja === 'object' && hoja !== null}
        onCerrar={() => setHoja(null)}
        titulo="Restablecer contraseña"
        subtitulo={typeof hoja === 'object' && hoja ? hoja.restablecer.nombre : undefined}
      >
        {typeof hoja === 'object' && hoja && <Restablecer usuario={hoja.restablecer} onListo={cargar} onCerrar={() => setHoja(null)} />}
      </Hoja>
    </div>
  )
}

function Acciones({ enviando, texto, onCerrar }: { enviando: boolean; texto: string; onCerrar(): void }) {
  return (
    <div className="mt-5 grid grid-cols-5 gap-3">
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

function Listo({ onCerrar }: { onCerrar(): void }) {
  return (
    <button
      type="button"
      onClick={onCerrar}
      className="mt-5 h-14 w-full rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800"
    >
      Listo
    </button>
  )
}

function NuevoUsuario({ onListo, onCerrar }: { onListo(): Promise<void>; onCerrar(): void }) {
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [rol, setRol] = useState<RolEmpresa>('vendedor')
  const [modo, setModo] = useState<ModoPassword>('generar')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [creado, setCreado] = useState<Credencial | null>(null)
  const { enviando, enviar } = useEnvio()

  if (creado) {
    return (
      <>
        <p className="mb-3 text-sm text-slate-600">
          <b>{creado.nombre}</b> ya puede entrar. Pásale sus datos:
        </p>
        <ContrasenaTemporal {...creado} />
        <Listo onCerrar={onCerrar} />
      </>
    )
  }

  const guardar = () =>
    enviar(async () => {
      const err = !nombre.trim()
        ? 'Escribe el nombre.'
        : !email.includes('@')
          ? 'Escribe un correo válido.'
          : errorPasswordManual(modo, password)
      setError(err)
      if (err) return
      try {
        const r = await api.post<{ usuario: UsuarioSesion; password: string }>('/usuarios', {
          nombre: nombre.trim(),
          email: email.trim(),
          rol,
          ...(modo === 'escribir' ? { password } : {}),
        })
        setCreado({ email: r.usuario.email, password: r.password, nombre: r.usuario.nombre })
        await onListo()
      } catch (e) {
        setError(textoError(e, 'No se pudo crear el usuario'))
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
      <Campo etiqueta="Nombre">
        <input className={claseInput} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
      </Campo>
      <Campo etiqueta="Correo (con este entra)">
        <input type="email" className={claseInput} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
      </Campo>
      <div>
        <span className="mb-1.5 block text-sm font-bold text-slate-700">Rol</span>
        <Segmentado<RolEmpresa> opciones={ROLES} valor={rol} onCambio={setRol} />
      </div>
      <ElegirPassword modo={modo} onModo={setModo} password={password} onPassword={setPassword} />
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Acciones enviando={enviando} texto="Crear usuario" onCerrar={onCerrar} />
    </form>
  )
}

function Invitar({ onListo, onCerrar }: { onListo(): Promise<void>; onCerrar(): void }) {
  const [email, setEmail] = useState('')
  const [rol, setRol] = useState<RolEmpresa>('vendedor')
  const [error, setError] = useState<string | null>(null)
  const [enlace, setEnlace] = useState<{ url: string; correoEnviado: boolean } | null>(null)
  const { enviando, enviar } = useEnvio()

  if (enlace) {
    return (
      <>
        <InvitacionEnviada enlace={enlace.url} email={email.trim().toLowerCase()} correoEnviado={enlace.correoEnviado} />
        <Listo onCerrar={onCerrar} />
      </>
    )
  }

  const invitar = () =>
    enviar(async () => {
      const err = !email.includes('@') ? 'Escribe un correo válido.' : null
      setError(err)
      if (err) return
      try {
        const r = await api.post<{ token: string; correoEnviado: boolean }>('/invitaciones', { email: email.trim(), rol })
        setEnlace({ url: enlaceDe(r.token), correoEnviado: r.correoEnviado })
        await onListo()
      } catch (e) {
        setError(textoError(e, 'No se pudo crear la invitación'))
      }
    })

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void invitar()
      }}
    >
      <Campo etiqueta="Correo de la persona">
        <input type="email" className={claseInput} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus autoComplete="off" />
      </Campo>
      <div>
        <span className="mb-1.5 block text-sm font-bold text-slate-700">Rol</span>
        <Segmentado<RolEmpresa> opciones={ROLES} valor={rol} onCambio={setRol} />
      </div>
      <p className="text-xs text-slate-500">
        Le llegará un correo para activar su cuenta: verá su correo y rol, y elegirá su nombre y contraseña.
      </p>
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Acciones enviando={enviando} texto="Enviar invitación" onCerrar={onCerrar} />
    </form>
  )
}

function Restablecer({ usuario, onListo, onCerrar }: { usuario: UsuarioSesion; onListo(): Promise<void>; onCerrar(): void }) {
  const [modo, setModo] = useState<ModoPassword>('generar')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [nueva, setNueva] = useState<string | null>(null)
  const { enviando, enviar } = useEnvio()

  if (nueva) {
    return (
      <>
        <p className="mb-3 text-sm text-slate-600">Se cerraron sus sesiones abiertas. Al entrar le pedirá elegir otra.</p>
        <ContrasenaTemporal email={usuario.email} password={nueva} nombre={usuario.nombre} />
        <Listo onCerrar={onCerrar} />
      </>
    )
  }

  const guardar = () =>
    enviar(async () => {
      const err = errorPasswordManual(modo, password)
      setError(err)
      if (err) return
      try {
        const r = await api.post<{ password: string }>(
          `/usuarios/${usuario.id}/restablecer-password`,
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
        Le pondrás una contraseña nueva a <b>{usuario.email}</b>. La actual deja de funcionar y se cierran sus sesiones.
      </p>
      <ElegirPassword modo={modo} onModo={setModo} password={password} onPassword={setPassword} />
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Acciones enviando={enviando} texto="Restablecer" onCerrar={onCerrar} />
    </form>
  )
}
