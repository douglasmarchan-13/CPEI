import { Ban, CircleCheck, Contact, Copy, Landmark, MessageCircle, Package, Pencil, Phone, Save, StickyNote } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../../auth/sesion'
import { Hoja } from '../../components/Hoja'
import { Campo, claseInput } from '../../components/ui'
import { TIPOS_COMPRA } from '../../domain/catalogo'
import { abonadoCuenta, contactoDe, estadoCuenta, nombresDeProveedores, pagosDe, saldoCuenta } from '../../domain/proveedores'
import type { CuentaPorPagar, MetodoPagoProveedor, PagoProveedor, TipoCompra } from '../../domain/tipos'
import { api, seg, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { copiarTexto } from '../../utils/portapapeles'
import { DIA_MS, aInputFecha, deInputFecha, fFecha, fClabe, fTel, mxn2, r2, soloDigitos } from '../../utils/formato'
import { ESTILO_TONO, ICONO_TIPO } from './estilos'

export type ModoCuenta = 'detalle' | 'pagar' | 'editar'

interface Props {
  /** Cuenta abierta y con qué se abre: sus datos, registrar un pago o editarla */
  abierta: { id: string; modo: ModoCuenta } | null
  onCerrar(): void
}

const METODOS: MetodoPagoProveedor[] = ['Transferencia', 'Efectivo', 'Cheque', 'Tarjeta']
const REFERENCIA: Record<MetodoPagoProveedor, string> = {
  Transferencia: 'Clave de rastreo o número de operación',
  Efectivo: 'Opcional (quién recibió, recibo…)',
  Cheque: 'Número de cheque',
  Tarjeta: 'Últimos 4 dígitos o autorización',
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

function Titulo({ icono: Icono, children }: { icono: typeof Contact; children: ReactNode }) {
  return (
    <h3 className="mt-5 mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
      <Icono className="size-4" />
      {children}
    </h3>
  )
}

function Botones({ enviando, onCancelar, texto }: { enviando: boolean; onCancelar(): void; texto: string }) {
  return (
    <div className="mt-5 grid grid-cols-5 gap-3">
      <button
        type="button"
        onClick={onCancelar}
        className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={enviando}
        className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800 disabled:opacity-50"
      >
        <Save className="size-5" />
        {enviando ? 'Guardando…' : texto}
      </button>
    </div>
  )
}

export function DetalleCuentaHoja({ abierta, onCerrar }: Props) {
  const { datos } = useDatos()
  const cuenta = abierta ? datos.proveedores.find((c) => c.id === abierta.id) : undefined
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
            {cuenta.tipo} · {cuenta.id}
            {contactoDe(cuenta).ciudad ? ` · ${contactoDe(cuenta).ciudad}` : ''}
          </span>
        )
      }
    >
      {cuenta && abierta && <Cuerpo key={`${abierta.id}-${abierta.modo}`} cuenta={cuenta} modoInicial={abierta.modo} onCerrar={onCerrar} />}
    </Hoja>
  )
}

function Cuerpo({ cuenta, modoInicial, onCerrar }: { cuenta: CuentaPorPagar; modoInicial: ModoCuenta; onCerrar(): void }) {
  const [modo, setModo] = useState(modoInicial)
  // Si se abrió directo a pagar o editar, al terminar se cierra; si no, regresa a los datos
  const volver = () => (modoInicial === 'detalle' ? setModo('detalle') : onCerrar())
  if (modo === 'pagar' && !cuenta.pagado) return <FormPago cuenta={cuenta} onListo={volver} />
  if (modo === 'editar') return <FormEditar cuenta={cuenta} onListo={volver} />
  return <Detalle cuenta={cuenta} onPagar={() => setModo('pagar')} onEditar={() => setModo('editar')} />
}

/* ------------------------------------------------------------------ */
/* Datos de la cuenta                                                  */
/* ------------------------------------------------------------------ */

function Detalle({ cuenta: c, onPagar, onEditar }: { cuenta: CuentaPorPagar; onPagar(): void; onEditar(): void }) {
  const { avisar } = useAviso()
  const info = contactoDe(c)
  const { tono, etiqueta } = estadoCuenta(c)
  const estilo = ESTILO_TONO[tono]
  const compra = c.compra || new Date(new Date(c.vence).getTime() - 30 * DIA_MS).toISOString()
  const tel = soloDigitos(info.tel ?? '')
  const abonado = abonadoCuenta(c)
  const pagos = pagosDe(c)

  return (
    <>
      <div className={`rounded-2xl p-5 text-white ${c.pagado ? 'bg-emerald-600' : 'bg-navy-700'}`}>
        <p className="text-xs font-bold tracking-wide uppercase opacity-80">
          {c.pagado ? 'Monto pagado' : abonado > 0 ? 'Resta por pagar' : 'Monto a pagar'}
        </p>
        <p className="text-4xl font-extrabold">{mxn2(c.pagado ? c.monto : saldoCuenta(c))}</p>
        {!c.pagado && abonado > 0 && (
          <p className="text-sm opacity-90">
            de {mxn2(c.monto)} · abonado {mxn2(abonado)}
          </p>
        )}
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

      {pagos.length > 0 && (
        <>
          <Titulo icono={CircleCheck}>Pagos</Titulo>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {pagos.map((p) => (
              <RenglonPago key={p.id} cuenta={c} pago={p} />
            ))}
          </ul>
        </>
      )}

      {(info.contacto || tel) && (
        <>
          <Titulo icono={Contact}>Contacto</Titulo>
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
          <Titulo icono={Landmark}>Datos para transferir</Titulo>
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

      <div className="mt-5 space-y-2">
        {!c.pagado && (
          <button
            type="button"
            onClick={onPagar}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-bold text-white shadow-md hover:bg-emerald-700"
          >
            <CircleCheck className="size-6" />
            Registrar pago
          </button>
        )}
        <button
          type="button"
          onClick={onEditar}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
        >
          <Pencil className="size-4" />
          Corregir datos de la cuenta
        </button>
      </div>
    </>
  )
}

/** Un pago del historial; los vigentes se pueden anular con un motivo */
function RenglonPago({ cuenta, pago: p }: { cuenta: CuentaPorPagar; pago: PagoProveedor }) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const [anulando, setAnulando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')

  const anular = () =>
    enviar(async () => {
      if (motivo.trim().length < 5) return setError('Escribe el motivo (al menos 5 letras).')
      try {
        await ejecutar(() => api.post(`/cuentas/${seg(cuenta.id)}/pagos/${p.id}/anular`, { motivo: motivo.trim() }))
        avisar(`Pago de ${mxn2(p.monto)} anulado`)
      } catch (e) {
        setError(textoError(e, 'No se pudo anular el pago'))
      }
    })

  return (
    <li className={`p-3 ${p.anulado ? 'bg-slate-50' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={`font-bold ${p.anulado ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{mxn2(p.monto)}</p>
          <p className="text-sm text-slate-500">
            {fFecha(p.fecha)} · {p.metodo}
            {p.deCaja ? ' (de la caja)' : ''}
            {p.referencia ? ` · ${p.referencia}` : ''}
          </p>
          {p.anulado && <p className="text-xs font-semibold text-red-600">Anulado: {p.anulado.motivo}</p>}
        </div>
        {!p.anulado && !anulando && (
          <button
            type="button"
            onClick={() => setAnulando(true)}
            className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-bold text-red-600 hover:bg-red-50"
          >
            <Ban className="size-4" />
            Anular
          </button>
        )}
      </div>
      {anulando && (
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            void anular()
          }}
        >
          <input
            className={claseInput}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="¿Por qué se anula? Ej. se capturó dos veces"
            maxLength={300}
            autoFocus
          />
          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setAnulando(false)
                setError('')
              }}
              className="h-11 rounded-xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
            >
              No anular
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="h-11 rounded-xl bg-red-600 font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              Anular pago
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

/* ------------------------------------------------------------------ */
/* Registrar un pago                                                   */
/* ------------------------------------------------------------------ */

function FormPago({ cuenta: c, onListo }: { cuenta: CuentaPorPagar; onListo(): void }) {
  const { ejecutar } = useDatos()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const saldo = saldoCuenta(c)
  const [hoy] = useState(() => aInputFecha(new Date()))
  const [montoTxt, setMontoTxt] = useState(String(saldo))
  const [metodo, setMetodo] = useState<MetodoPagoProveedor>(contactoDe(c).clabe ? 'Transferencia' : 'Efectivo')
  const [fecha, setFecha] = useState(hoy)
  const [referencia, setReferencia] = useState('')
  // Lo normal es pagar en efectivo con el dinero de la caja; se puede desmarcar
  const [deCajaMarcado, setDeCaja] = useState(true)
  const [error, setError] = useState('')
  const monto = r2(Number.parseFloat(montoTxt) || 0)
  // Solo hoy: la caja de otro día ya se contó
  const puedeSerDeCaja = metodo === 'Efectivo' && fecha === hoy
  const deCaja = puedeSerDeCaja && deCajaMarcado
  const resta = r2(saldo - monto)

  const pagar = () =>
    enviar(async () => {
      const err =
        monto <= 0
          ? 'Escribe cuánto pagaste.'
          : monto > saldo
            ? `Solo faltan ${mxn2(saldo)} por pagar.`
            : !fecha || fecha > hoy
              ? 'La fecha del pago no puede ser futura.'
              : ''
      setError(err)
      if (err) return
      const antes = new Set((c.pagos ?? []).map((p) => p.id))
      try {
        const nueva = await ejecutar(() =>
          api.post<CuentaPorPagar>(`/cuentas/${seg(c.id)}/pagos`, {
            monto,
            metodo,
            ...(fecha !== hoy ? { fecha: deInputFecha(fecha) } : {}),
            referencia: referencia.trim(),
            deCaja,
          }),
        )
        onListo()
        const pago = nueva.pagos?.find((p) => !antes.has(p.id))
        avisar(
          resta > 0 ? `Pago de ${mxn2(monto)} a ${c.proveedor} registrado. Restan ${mxn2(resta)}.` : `Cuenta con ${c.proveedor} liquidada`,
          'ok',
          pago && {
            etiqueta: 'Deshacer',
            hacer: () =>
              void ejecutar(() => api.post(`/cuentas/${seg(c.id)}/pagos/${pago.id}/anular`, { motivo: 'Se deshizo al registrarlo' })).catch(
                (e) => avisar(textoError(e), 'alerta'),
              ),
          },
        )
      } catch (e) {
        setError(textoError(e, 'No se pudo registrar el pago'))
      }
    })

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void pagar()
      }}
    >
      <div className="rounded-2xl bg-navy-700 p-4 text-white">
        <p className="text-xs font-bold tracking-wide uppercase opacity-80">Falta por pagar</p>
        <p className="text-3xl font-extrabold">{mxn2(saldo)}</p>
        <p className="text-sm opacity-90">
          {c.concepto} · Factura {c.factura}
        </p>
      </div>

      <Campo etiqueta="¿Cuánto pagaste?">
        <div className="relative">
          <span className="absolute top-1/2 left-4 -translate-y-1/2 text-lg font-bold text-slate-400">$</span>
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            max={saldo}
            value={montoTxt}
            onChange={(e) => setMontoTxt(e.target.value)}
            className={`${claseInput} pl-9 text-lg font-bold`}
            autoFocus
          />
        </div>
      </Campo>
      <div className="flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => setMontoTxt(String(saldo))}
          className="h-10 rounded-lg bg-slate-100 px-3 font-bold text-slate-700 hover:bg-slate-200"
        >
          Todo ({mxn2(saldo)})
        </button>
        <button
          type="button"
          onClick={() => setMontoTxt(String(r2(saldo / 2)))}
          className="h-10 rounded-lg bg-slate-100 px-3 font-bold text-slate-700 hover:bg-slate-200"
        >
          La mitad
        </button>
      </div>
      {monto > 0 && monto < saldo && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Pago parcial: después de este pago restarán <b>{mxn2(resta)}</b>.
        </p>
      )}

      <div>
        <span className="mb-1.5 block text-sm font-bold text-slate-700">Cómo pagaste</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {METODOS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetodo(m)}
              className={`h-12 rounded-xl border-2 text-sm font-bold ${metodo === m ? 'border-navy-600 bg-navy-50 text-navy-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Fecha del pago">
          <input type="date" className={claseInput} value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} />
        </Campo>
        <Campo etiqueta="Referencia">
          <input
            className={claseInput}
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder={REFERENCIA[metodo]}
            maxLength={80}
          />
        </Campo>
      </div>

      {metodo === 'Efectivo' &&
        (puedeSerDeCaja ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-slate-200 p-3">
            <input
              type="checkbox"
              checked={deCajaMarcado}
              onChange={(e) => setDeCaja(e.target.checked)}
              className="mt-0.5 size-5 accent-navy-700"
            />
            <span className="text-sm">
              <b className="block text-slate-800">Salió del dinero de la caja</b>
              <span className="text-slate-500">
                {deCajaMarcado ? 'Se resta del efectivo en el corte de caja de este turno.' : 'No toca la caja (se pagó con otro dinero).'}
              </span>
            </span>
          </label>
        ) : (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            Con fecha de otro día no se resta de la caja de hoy. Si salió de la caja, regístralo con fecha de hoy.
          </p>
        ))}

      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Botones enviando={enviando} onCancelar={onListo} texto={monto >= saldo ? 'Liquidar' : 'Registrar pago'} />
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Corregir la cuenta                                                  */
/* ------------------------------------------------------------------ */

function FormEditar({ cuenta: c, onListo }: { cuenta: CuentaPorPagar; onListo(): void }) {
  const { datos, ejecutar } = useDatos()
  const { avisar } = useAviso()
  const { enviando, enviar } = useEnvio()
  const esGerente = useAuth().usuario?.rol === 'gerente'
  const deCompra = c.tipo === 'Prendas'
  const abonado = abonadoCuenta(c)
  const montoBloqueado = deCompra || (abonado > 0 && !esGerente)
  const proveedores = [...new Set([c.proveedor, ...nombresDeProveedores(datos.proveedores)])]

  const [proveedor, setProveedor] = useState(c.proveedor)
  const [tipo, setTipo] = useState<TipoCompra>(c.tipo)
  const [concepto, setConcepto] = useState(c.concepto)
  const [factura, setFactura] = useState(c.factura === 'S/N' ? '' : c.factura)
  const [montoTxt, setMontoTxt] = useState(String(c.monto))
  const [compra, setCompra] = useState(aInputFecha(c.compra || c.vence))
  const [vence, setVence] = useState(aInputFecha(c.vence))
  const [notas, setNotas] = useState(c.notas ?? '')
  const [error, setError] = useState('')

  const guardar = () =>
    enviar(async () => {
      const monto = r2(Number.parseFloat(montoTxt) || 0)
      const err = !concepto.trim()
        ? 'Escribe el concepto.'
        : monto <= 0
          ? 'Escribe un monto mayor a $0.'
          : monto < abonado
            ? `Ya se pagaron ${mxn2(abonado)}: el monto no puede ser menor. Si un pago estuvo mal, anúlalo primero.`
            : vence < compra
              ? 'La fecha límite no puede ser antes de la fecha de compra.'
              : ''
      setError(err)
      if (err) return
      // Solo lo que cambió
      const cambios: Record<string, unknown> = {}
      if (proveedor !== c.proveedor) cambios.proveedor = proveedor
      if (tipo !== c.tipo) cambios.tipo = tipo
      if (concepto.trim() !== c.concepto) cambios.concepto = concepto.trim()
      if ((factura.trim() || 'S/N') !== c.factura) cambios.factura = factura.trim()
      if (monto !== c.monto) cambios.monto = monto
      if (compra !== aInputFecha(c.compra || c.vence)) cambios.compra = deInputFecha(compra)
      if (vence !== aInputFecha(c.vence)) cambios.vence = deInputFecha(vence)
      if (notas.trim() !== (c.notas ?? '')) cambios.notas = notas.trim()
      if (!Object.keys(cambios).length) return onListo()
      try {
        await ejecutar(() => api.patch(`/cuentas/${seg(c.id)}`, cambios))
        avisar(`Cuenta ${c.id} corregida`)
        onListo()
      } catch (e) {
        setError(textoError(e, 'No se pudo guardar'))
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
      {deCompra && (
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          Esta cuenta viene de una compra de mercancía: el proveedor, el tipo y el monto se corrigen cancelando la compra y volviéndola a
          capturar.
        </p>
      )}
      {!deCompra && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Proveedor">
            <select className={claseInput} value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
              {proveedores.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Tipo">
            <select className={claseInput} value={tipo} onChange={(e) => setTipo(e.target.value as TipoCompra)}>
              {TIPOS_COMPRA.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Campo>
        </div>
      )}
      <Campo etiqueta="Concepto">
        <textarea
          rows={2}
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          maxLength={300}
          className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-base focus:border-navy-500 focus:outline-none"
        />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="No. de factura">
          <input className={claseInput} value={factura} onChange={(e) => setFactura(e.target.value)} placeholder="S/N" maxLength={60} />
        </Campo>
        <Campo etiqueta="Monto">
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={montoTxt}
            onChange={(e) => setMontoTxt(e.target.value)}
            disabled={montoBloqueado}
            className={`${claseInput} font-bold disabled:bg-slate-100 disabled:text-slate-500`}
          />
        </Campo>
      </div>
      {!deCompra && abonado > 0 && (
        <p className="-mt-2 text-xs text-slate-500">
          {esGerente
            ? `Ya se pagaron ${mxn2(abonado)}: el monto no puede ser menor.`
            : 'Esta cuenta ya tiene pagos: solo el gerente puede cambiar el monto.'}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha de compra">
          <input type="date" className={claseInput} value={compra} onChange={(e) => setCompra(e.target.value)} />
        </Campo>
        <Campo etiqueta="Fecha límite de pago">
          <input type="date" className={claseInput} value={vence} onChange={(e) => setVence(e.target.value)} />
        </Campo>
      </div>
      <Campo etiqueta="Notas">
        <input className={claseInput} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" maxLength={500} />
      </Campo>
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <Botones enviando={enviando} onCancelar={onListo} texto="Guardar cambios" />
    </form>
  )
}
