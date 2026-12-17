-- =====================================================================
-- CPEI · Migración 006: anular abonos y cancelar pedidos.
-- Nada se borra: el abono o el pedido se marca con la fecha, quién lo hizo
-- y el motivo. Un abono anulado deja de contar para el saldo, el dashboard
-- y la caja. Si ya estaba en un corte cerrado, el corte del turno en que se
-- anula lo resta como devolución al cliente.
-- Un pedido cancelado deja de apartar inventario y de contar como venta.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

alter table abonos add column if not exists anulado_en timestamptz;
alter table abonos add column if not exists anulado_por uuid references usuarios (id) on delete set null;
alter table abonos add column if not exists motivo_anulacion text;
alter table abonos drop constraint if exists abonos_anulacion_check;
alter table abonos add constraint abonos_anulacion_check
  check (anulado_en is null or length(trim(coalesce(motivo_anulacion, ''))) > 0);
create index if not exists abonos_empresa_anulado_idx on abonos (empresa_id, anulado_en) where anulado_en is not null;
comment on column abonos.anulado_en is 'Cuándo se anuló (null = vigente). Se devuelve el dinero al cliente.';

alter table pedidos add column if not exists cancelado_en timestamptz;
alter table pedidos add column if not exists cancelado_por uuid references usuarios (id) on delete set null;
alter table pedidos add column if not exists motivo_cancelacion text;
alter table pedidos drop constraint if exists pedidos_cancelacion_check;
alter table pedidos add constraint pedidos_cancelacion_check
  check (cancelado_en is null or length(trim(coalesce(motivo_cancelacion, ''))) > 0);
create index if not exists pedidos_empresa_cancelado_idx on pedidos (empresa_id, cancelado_en) where cancelado_en is not null;
comment on column pedidos.cancelado_en is 'Cuándo se canceló (null = vigente). Ya no aparta inventario ni cuenta como venta.';

commit;
