-- =====================================================================
-- CPEI · Migración 009: bitácora de auditoría.
-- Cada cambio que se hace en el sistema (pedidos, abonos, anulaciones,
-- ajustes de inventario, compras, pagos, cortes, catálogo, usuarios…)
-- queda registrado con quién, cuándo, qué y, en las ediciones, el valor
-- de antes y el de después. Solo se agrega; nunca se edita ni se borra.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

create table if not exists bitacora (
  id              bigint generated always as identity primary key,
  empresa_id      uuid not null references empresas (id) on delete cascade,
  usuario_id      uuid references usuarios (id) on delete set null,
  -- Nombre al momento del cambio (por si después lo renombran o lo borran)
  usuario_nombre  text not null default '',
  fecha           timestamptz not null default now(),
  -- ventas, caja, inventario, compras, proveedores, catalogo, tienda, otros
  categoria       text not null,
  -- Ruta de la API: 'POST /pedidos/:folio/abonos'
  accion          text not null,
  -- Folio o clave principal: P-1041, R-1203, C-0007…
  referencia      text not null default '',
  -- Lo que pasó, en español: 'Anuló el recibo R-1203 del pedido P-1041: "Se cobró dos veces"'
  resumen         text not null,
  -- Datos enviados (sin contraseñas ni tokens) y cambios { campo: [antes, después] }
  detalle         jsonb not null default '{}'::jsonb
);
comment on table bitacora is 'Auditoría: quién cambió qué y cuándo. Solo se agrega.';

create index if not exists bitacora_empresa_fecha_idx on bitacora (empresa_id, fecha desc, id desc);
create index if not exists bitacora_empresa_usuario_idx on bitacora (empresa_id, usuario_id, fecha desc);
create index if not exists bitacora_empresa_categoria_idx on bitacora (empresa_id, categoria, fecha desc);

commit;
