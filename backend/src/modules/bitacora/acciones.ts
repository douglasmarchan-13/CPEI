/**
 * Qué se anota en la bitácora por cada ruta que cambia datos.
 * La clave es el método y la ruta de la API ('POST /pedidos/:folio/abonos').
 * Una ruta que no esté aquí se anota igual, con su método y ruta (categoría "otros"),
 * para que nunca se quede un cambio sin registrar.
 */

export const CATEGORIAS = ['ventas', 'caja', 'inventario', 'compras', 'proveedores', 'catalogo', 'tienda', 'otros'] as const
export type Categoria = (typeof CATEGORIAS)[number]

export interface Contexto {
  params: Record<string, string>
  body: any
  respuesta: any
}

export interface Descripcion {
  categoria: Categoria
  resumen: string
  referencia?: string
}

/** null = no se anota (consultas que usan POST, como "planear") */
type Describir = (c: Contexto) => Descripcion | null

/** $1,260.50 */
export const dinero = (n: unknown) =>
  `$${Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

const piezas = (n: unknown) => `${Number(n ?? 0)} ${Number(n) === 1 ? 'pieza' : 'piezas'}`
const conMotivo = (motivo: unknown) => (typeof motivo === 'string' && motivo.trim() ? `: “${motivo.trim()}”` : '')
const conSigno = (n: number) => (n > 0 ? `+${n}` : String(n))
const ROL: Record<string, string> = { gerente: 'gerente', vendedor: 'vendedor' }

export const ACCIONES: Record<string, Describir> = {
  /* ---------- Pedidos, abonos y entregas ---------- */
  'POST /pedidos/planear': () => null,
  'POST /pedidos': ({ body: b, respuesta: r }) => ({
    categoria: 'ventas',
    referencia: r?.pedidoId,
    resumen:
      `Levantó el pedido ${r?.pedidoId ?? ''} de ${b?.alumno ?? ''}` +
      (r?.pedido?.total !== undefined ? ` por ${dinero(r.pedido.total)}` : '') +
      (Number(b?.anticipo) > 0 ? ` con anticipo de ${dinero(b.anticipo)} (${b.metodo}, recibo ${r?.folio ?? ''})` : '') +
      (r?.entrega ? ` y se llevó ${piezas(r.entrega.piezas)}` : ''),
  }),
  'PATCH /pedidos/:folio/telefono': ({ params: p, body: b }) => ({
    categoria: 'ventas',
    referencia: p.folio,
    resumen: `Cambió el teléfono del pedido ${p.folio} a ${b?.tel ?? ''}`,
  }),
  'POST /pedidos/:folio/abonos': ({ params: p, body: b, respuesta: r }) => ({
    categoria: 'ventas',
    referencia: `${p.folio} · ${r?.folio ?? ''}`,
    resumen:
      `Cobró el abono ${r?.folio ?? ''} de ${dinero(b?.monto)} (${b?.metodo}) del pedido ${p.folio}` +
      (r?.liquidado ? ' y quedó liquidado' : '') +
      (r?.entrega ? `; se llevó ${piezas(r.entrega.piezas)}` : ''),
  }),
  'POST /pedidos/:folio/abonos/:recibo/anular': ({ params: p, body: b, respuesta: r }) => {
    const abono = r?.pedido?.abonos?.find((a: any) => a.folio === p.recibo)
    return {
      categoria: 'ventas',
      referencia: `${p.folio} · ${p.recibo}`,
      resumen: `Anuló el recibo ${p.recibo}${abono ? ` de ${dinero(abono.monto)} (${abono.metodo})` : ''} del pedido ${p.folio}${conMotivo(b?.motivo)}`,
    }
  },
  'POST /pedidos/:folio/cancelar': ({ params: p, body: b }) => ({
    categoria: 'ventas',
    referencia: p.folio,
    resumen: `Canceló el pedido ${p.folio}${conMotivo(b?.motivo)}`,
  }),
  'POST /pedidos/:folio/entregas': ({ params: p, respuesta: r }) => ({
    categoria: 'ventas',
    referencia: `${p.folio} · ${r?.entrega?.entregaId ?? ''}`,
    resumen: `Entregó ${piezas(r?.entrega?.piezas)} del pedido ${p.folio}`,
  }),
  'DELETE /pedidos/:folio/entregas/:entrega': ({ params: p }) => ({
    categoria: 'ventas',
    referencia: `${p.folio} · ${p.entrega}`,
    resumen: `Deshizo la entrega ${p.entrega} del pedido ${p.folio} (las prendas regresaron al inventario)`,
  }),
  'POST /pedidos/:folio/taller': ({ params: p, respuesta: r }) => ({
    categoria: 'ventas',
    referencia: p.folio,
    resumen: `Recibió del taller ${piezas(r?.recibidas)} para el pedido ${p.folio}`,
  }),
  'PATCH /clientes/:id': ({ respuesta: r }) => ({
    categoria: 'ventas',
    referencia: r?.nombre,
    resumen: `Editó los datos del cliente ${r?.nombre ?? ''}`,
  }),

  /* ---------- Caja ---------- */
  'POST /caja/cortes': ({ respuesta: r }) => {
    const dif = Math.round((Number(r?.declarado?.efectivo ?? 0) - Number(r?.esperado?.efectivo ?? 0)) * 100) / 100
    return {
      categoria: 'caja',
      referencia: r?.folio,
      resumen:
        `Cerró la caja con el corte ${r?.folio ?? ''}` +
        (dif === 0 ? '; el efectivo cuadró' : dif > 0 ? `; sobraron ${dinero(dif)} de efectivo` : `; faltaron ${dinero(-dif)} de efectivo`),
    }
  },

  /* ---------- Inventario ---------- */
  'POST /inventario': ({ body: b, respuesta: r }) => ({
    categoria: 'inventario',
    referencia: r?.id,
    resumen: `Dio de alta ${r?.prenda ?? b?.prenda} para ${b?.escuela} a ${dinero(b?.precio)}`,
  }),
  'PATCH /inventario/:clave': ({ params: p, body: b, respuesta: r }) => ({
    categoria: 'inventario',
    referencia: p.clave,
    resumen:
      b?.activo === false
        ? `Dio de baja el artículo ${r?.prenda ?? p.clave}`
        : b?.activo === true && Object.keys(b).length === 1
          ? `Reactivó el artículo ${r?.prenda ?? p.clave}`
          : `Editó el artículo ${r?.prenda ?? p.clave}`,
  }),
  'POST /inventario/:clave/ajustes': ({ params: p, body: b, respuesta: r }) => ({
    categoria: 'inventario',
    referencia: p.clave,
    resumen: `Ajustó el inventario de ${r?.item?.prenda ?? p.clave} (${conSigno(Number(r?.neto ?? 0))} piezas)${conMotivo(b?.motivo)}`,
  }),

  /* ---------- Compras ---------- */
  'POST /compras': ({ body: b, respuesta: r }) => ({
    categoria: 'compras',
    referencia: r?.id,
    resumen: `Registró la compra ${r?.id ?? ''} a ${r?.proveedor ?? b?.proveedor}: ${piezas(r?.piezas)}, ${b?.pago === 'contado' ? 'de contado' : 'a crédito'}`,
  }),
  'POST /compras/:folio/cancelar': ({ params: p, body: b }) => ({
    categoria: 'compras',
    referencia: p.folio,
    resumen: `Canceló la compra ${p.folio}${conMotivo(b?.motivo)}`,
  }),

  /* ---------- Proveedores y cuentas por pagar ---------- */
  'POST /proveedores': ({ respuesta: r }) => ({
    categoria: 'proveedores',
    referencia: r?.nombre,
    resumen: `Dio de alta al proveedor ${r?.nombre ?? ''}`,
  }),
  'PATCH /proveedores/:id': ({ respuesta: r }) => ({
    categoria: 'proveedores',
    referencia: r?.nombre,
    resumen: `Editó los datos del proveedor ${r?.nombre ?? ''}`,
  }),
  'POST /cuentas': ({ respuesta: r }) => ({
    categoria: 'proveedores',
    referencia: r?.id,
    resumen: `Capturó la cuenta ${r?.id ?? ''} de ${r?.proveedor ?? ''} por ${dinero(r?.monto)}`,
  }),
  'PATCH /cuentas/:folio': ({ params: p, respuesta: r }) => ({
    categoria: 'proveedores',
    referencia: p.folio,
    resumen: `Editó la cuenta ${p.folio} de ${r?.proveedor ?? ''}`,
  }),
  'POST /cuentas/:folio/pagos': ({ params: p, body: b, respuesta: r }) => ({
    categoria: 'proveedores',
    referencia: p.folio,
    resumen:
      `Registró un pago ${b?.monto ? `de ${dinero(b.monto)} ` : 'por lo que faltaba '}(${b?.metodo}${b?.deCaja ? ', con dinero de la caja' : ''}) a la cuenta ${p.folio} de ${r?.proveedor ?? ''}` +
      (r?.pagado ? '; quedó pagada' : ''),
  }),
  'POST /cuentas/:folio/pagos/:id/anular': ({ params: p, body: b, respuesta: r }) => {
    const pago = r?.pagos?.find((x: any) => x.id === p.id)
    return {
      categoria: 'proveedores',
      referencia: p.folio,
      resumen: `Anuló un pago${pago ? ` de ${dinero(pago.monto)} (${pago.metodo})` : ''} de la cuenta ${p.folio}${conMotivo(b?.motivo)}`,
    }
  },
  'PATCH /cuentas/:folio/pago': ({ params: p, body: b }) => ({
    categoria: 'proveedores',
    referencia: p.folio,
    resumen: b?.pagado ? `Marcó como pagada la cuenta ${p.folio}` : `Regresó a pendiente la cuenta ${p.folio}`,
  }),

  /* ---------- Catálogo ---------- */
  'POST /escuelas': ({ respuesta: r }) => ({
    categoria: 'catalogo',
    referencia: r?.id,
    resumen: `Dio de alta la escuela ${r?.nombre ?? ''}`,
  }),
  'PATCH /escuelas/:clave': ({ params: p, body: b, respuesta: r }) => ({
    categoria: 'catalogo',
    referencia: p.clave,
    resumen:
      b?.activa === false
        ? `Dio de baja la escuela ${r?.nombre ?? p.clave}`
        : b?.activa === true && Object.keys(b).length === 1
          ? `Reactivó la escuela ${r?.nombre ?? p.clave}`
          : `Editó la escuela ${r?.nombre ?? p.clave}`,
  }),
  'POST /prendas': ({ respuesta: r }) => ({
    categoria: 'catalogo',
    referencia: r?.id,
    resumen: `Dio de alta la prenda ${r?.nombre ?? ''}`,
  }),
  'PATCH /prendas/:clave': ({ params: p, body: b, respuesta: r }) => ({
    categoria: 'catalogo',
    referencia: p.clave,
    resumen:
      b?.activa === false
        ? `Dio de baja la prenda ${r?.nombre ?? p.clave}`
        : b?.activa === true && Object.keys(b).length === 1
          ? `Reactivó la prenda ${r?.nombre ?? p.clave}`
          : `Editó la prenda ${r?.nombre ?? p.clave}`,
  }),

  /* ---------- Tienda, usuarios y accesos ---------- */
  'PATCH /empresa': () => ({ categoria: 'tienda', resumen: 'Cambió los datos de la tienda' }),
  'POST /usuarios': ({ respuesta: r }) => ({
    categoria: 'tienda',
    referencia: r?.usuario?.email,
    resumen: `Dio de alta al usuario ${r?.usuario?.nombre ?? ''} (${ROL[r?.usuario?.rol] ?? r?.usuario?.rol})`,
  }),
  'PATCH /usuarios/:id': ({ body: b, respuesta: r }) => ({
    categoria: 'tienda',
    referencia: r?.email,
    resumen:
      b?.activo === false
        ? `Desactivó al usuario ${r?.nombre ?? ''}`
        : b?.activo === true && Object.keys(b).length === 1
          ? `Reactivó al usuario ${r?.nombre ?? ''}`
          : `Editó al usuario ${r?.nombre ?? ''}`,
  }),
  'POST /usuarios/:id/restablecer-password': ({ respuesta: r }) => ({
    categoria: 'tienda',
    referencia: r?.usuario?.email,
    resumen: `Restableció la contraseña de ${r?.usuario?.nombre ?? ''}`,
  }),
  'POST /invitaciones': ({ body: b }) => ({
    categoria: 'tienda',
    referencia: b?.email,
    resumen: `Invitó a ${b?.email ?? ''} como ${ROL[b?.rol] ?? b?.rol}`,
  }),
  'DELETE /invitaciones/:id': ({ respuesta: r }) => ({
    categoria: 'tienda',
    referencia: r?.email,
    resumen: `Revocó la invitación de ${r?.email ?? ''}`,
  }),
  'POST /auth/cambiar-password': () => ({ categoria: 'tienda', resumen: 'Cambió su contraseña' }),
}

/** Descripción de una ruta (las que no están en el catálogo quedan en "otros") */
export function describir(clave: string, c: Contexto): Descripcion | null {
  const f = ACCIONES[clave]
  if (!f) return { categoria: 'otros', resumen: clave }
  return f(c)
}
