import { Save } from 'lucide-react'
import { useState } from 'react'
import { Hoja } from '../../components/Hoja'
import { Campo, claseInput } from '../../components/ui'
import { TIPOS_COMPRA } from '../../domain/catalogo'
import { nombresDeProveedores } from '../../domain/proveedores'
import type { CuentaPorPagar, TipoCompra } from '../../domain/tipos'
import { api, textoError } from '../../services/api'
import { useAviso, useDatos } from '../../store/contextos'
import { useEnvio } from '../../store/useEnvio'
import { DIA_MS, aInputFecha, deInputFecha, mxn, r2, soloDigitos } from '../../utils/formato'
import { ICONO_TIPO } from './estilos'

const NUEVO = '__nuevo'

export function NuevaCuentaHoja({ abierta, onCerrar, onCreada }: { abierta: boolean; onCerrar(): void; onCreada(id: string): void }) {
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Nueva cuenta por pagar">
      {abierta && <Formulario onCerrar={onCerrar} onCreada={onCreada} />}
    </Hoja>
  )
}

function Formulario({ onCerrar, onCreada }: { onCerrar(): void; onCreada(id: string): void }) {
  const { datos, ejecutar } = useDatos()
  const { enviando, enviar } = useEnvio()
  const { avisar } = useAviso()
  const nombres = nombresDeProveedores(datos.proveedores)

  const tipoPrevio = (nombre: string) => datos.proveedores.find((c) => c.proveedor === nombre)?.tipo
  const [proveedor, setProveedor] = useState(nombres[0] ?? NUEVO)
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [contacto, setContacto] = useState('')
  const [tel, setTel] = useState('')
  const [tipo, setTipo] = useState<TipoCompra>(tipoPrevio(nombres[0] ?? '') ?? 'Telas')
  const [concepto, setConcepto] = useState('')
  const [factura, setFactura] = useState('')
  const [montoTxt, setMontoTxt] = useState('')
  const [compra, setCompra] = useState(() => aInputFecha(new Date()))
  const [vence, setVence] = useState(() => aInputFecha(new Date(Date.now() + 15 * DIA_MS)))
  const [notas, setNotas] = useState('')
  const [error, setError] = useState('')

  const esNuevo = proveedor === NUEVO

  const credito = (dias: number) => {
    const base = compra ? new Date(deInputFecha(compra)) : new Date()
    setVence(aInputFecha(new Date(base.getTime() + dias * DIA_MS)))
  }

  const guardar = () => {
    const nombre = (esNuevo ? nombreNuevo : proveedor).trim()
    const monto = r2(Number.parseFloat(montoTxt) || 0)
    const telefono = soloDigitos(tel)
    const err = !nombre
      ? 'Escribe el nombre del proveedor.'
      : !concepto.trim()
        ? 'Escribe el concepto de la compra.'
        : monto <= 0
          ? 'Escribe un monto mayor a $0.'
          : !vence
            ? 'Elige la fecha límite de pago.'
            : esNuevo && telefono && telefono.length !== 10
              ? 'El teléfono debe tener 10 dígitos.'
              : ''
    setError(err)
    if (err) return

    void enviar(async () => {
      let cuenta: CuentaPorPagar
      try {
        cuenta = await ejecutar(() =>
          api.post<CuentaPorPagar>('/cuentas', {
            proveedor: nombre,
            tipo,
            concepto,
            factura,
            monto,
            compra: compra ? deInputFecha(compra) : new Date().toISOString(),
            vence: deInputFecha(vence),
            notas,
            info: esNuevo ? { contacto: contacto.trim(), tel: telefono } : undefined,
          }),
        )
      } catch (e) {
        setError(textoError(e, 'No se pudo guardar la cuenta'))
        return
      }
      onCerrar()
      avisar(`Cuenta de ${mxn(monto)} con ${nombre} agregada`, 'ok', { etiqueta: 'Ver', hacer: () => onCreada(cuenta.id) })
    })
  }

  return (
    <>
      <div className="space-y-4">
        <Campo etiqueta="Proveedor">
          <select
            className={claseInput}
            value={proveedor}
            onChange={(e) => {
              setProveedor(e.target.value)
              const previo = tipoPrevio(e.target.value)
              if (previo) setTipo(previo)
            }}
          >
            {nombres.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={NUEVO}>+ Otro proveedor…</option>
          </select>
        </Campo>

        {esNuevo && (
          <div className="space-y-3 rounded-2xl bg-slate-50 p-3">
            <Campo etiqueta="Nombre del proveedor">
              <input
                className={claseInput}
                value={nombreNuevo}
                onChange={(e) => setNombreNuevo(e.target.value)}
                placeholder="Ej. Telas y Hilos San Juan"
              />
            </Campo>
            <Campo etiqueta="Persona de contacto">
              <input className={claseInput} value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder="Opcional" />
            </Campo>
            <Campo etiqueta="Teléfono (10 dígitos)">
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
          </div>
        )}

        <div>
          <span className="mb-1.5 block text-sm font-bold text-slate-700">Tipo de compra</span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TIPOS_COMPRA.map((t) => {
              const Icono = ICONO_TIPO[t]
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipo(t)}
                  className={`flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 text-sm font-bold ${tipo === t ? 'border-navy-600 bg-navy-50 text-navy-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
                >
                  <Icono className="size-4" />
                  {t}
                </button>
              )
            })}
          </div>
        </div>

        <Campo etiqueta="Concepto">
          <textarea
            rows={2}
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Ej. 100 m de tela gabardina azul marino"
            className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-base focus:border-navy-500 focus:outline-none"
          />
        </Campo>

        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="No. de factura">
            <input className={claseInput} value={factura} onChange={(e) => setFactura(e.target.value)} placeholder="Opcional" />
          </Campo>
          <Campo etiqueta="Monto">
            <div className="relative">
              <span className="absolute top-1/2 left-4 -translate-y-1/2 text-lg font-bold text-slate-400">$</span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                value={montoTxt}
                onChange={(e) => setMontoTxt(e.target.value)}
                placeholder="0"
                className={`${claseInput} pl-9 font-bold`}
              />
            </div>
          </Campo>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Fecha de compra">
            <input type="date" className={claseInput} value={compra} onChange={(e) => setCompra(e.target.value)} />
          </Campo>
          <Campo etiqueta="Fecha límite de pago">
            <input type="date" className={claseInput} value={vence} onChange={(e) => setVence(e.target.value)} />
          </Campo>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-slate-500">Crédito:</span>
          {[15, 30, 45].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => credito(n)}
              className="h-10 rounded-lg bg-slate-100 px-3 font-bold text-slate-700 hover:bg-slate-200"
            >
              {n} días
            </button>
          ))}
        </div>

        <Campo etiqueta="Notas">
          <input className={claseInput} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" />
        </Campo>
      </div>

      {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
      <div className="mt-5 grid grid-cols-5 gap-3">
        <button
          type="button"
          onClick={onCerrar}
          className="col-span-2 h-14 rounded-2xl border-2 border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={guardar}
          disabled={enviando}
          className="col-span-3 flex h-14 items-center justify-center gap-2 rounded-2xl bg-navy-700 text-lg font-bold text-white hover:bg-navy-800"
        >
          <Save className="size-5" />
          Guardar
        </button>
      </div>
    </>
  )
}
