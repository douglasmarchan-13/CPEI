-- =====================================================================
-- CPEI · Migración 007: pagos parciales a proveedores.
-- Cada pago a una cuenta por pagar queda registrado con su monto, fecha,
-- método y referencia. La cuenta queda "pagada" cuando sus pagos vigentes
-- cubren el monto. Un pago equivocado no se borra: se anula con motivo.
-- Las cuentas que ya estaban pagadas reciben un pago por el total.
-- Un pago en efectivo puede salir del dinero de la caja (de_caja): el corte
-- del turno en que se registra lo resta del efectivo esperado.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

create table if not exists pagos_proveedor (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references empresas (id) on delete cascade,
  cuenta_id         uuid not null references cuentas_por_pagar (id) on delete cascade,
  monto             numeric(12, 2) not null check (monto > 0),
  fecha             timestamptz not null,
  metodo            text not null check (metodo in ('Transferencia', 'Efectivo', 'Cheque', 'Tarjeta')),
  -- Número de operación, folio del cheque…
  referencia        text,
  -- Se pagó con el efectivo de la caja: el corte del turno lo resta
  de_caja           boolean not null default false,
  usuario_id        uuid references usuarios (id) on delete set null,
  creado_en         timestamptz not null default now(),
  anulado_en        timestamptz,
  anulado_por       uuid references usuarios (id) on delete set null,
  motivo_anulacion  text,
  constraint pagos_proveedor_anulacion_check
    check (anulado_en is null or length(trim(coalesce(motivo_anulacion, ''))) > 0),
  constraint pagos_proveedor_de_caja_check check (not de_caja or metodo = 'Efectivo')
);
-- Por si ya se había creado la tabla sin esta columna
alter table pagos_proveedor add column if not exists de_caja boolean not null default false;
alter table pagos_proveedor drop constraint if exists pagos_proveedor_de_caja_check;
alter table pagos_proveedor add constraint pagos_proveedor_de_caja_check check (not de_caja or metodo = 'Efectivo');
create index if not exists pagos_proveedor_cuenta_idx on pagos_proveedor (cuenta_id);
create index if not exists pagos_proveedor_empresa_fecha_idx on pagos_proveedor (empresa_id, fecha);
create index if not exists pagos_proveedor_caja_idx on pagos_proveedor (empresa_id, creado_en) where de_caja;
comment on table pagos_proveedor is 'Pagos (totales o parciales) a una cuenta por pagar. anulado_en = no cuenta.';

-- Las cuentas ya pagadas: un pago por el total en su fecha de pago
insert into pagos_proveedor (empresa_id, cuenta_id, monto, fecha, metodo, referencia, usuario_id)
select c.empresa_id, c.id, c.monto, c.fecha_pago, 'Transferencia', 'Pagada antes de los pagos parciales', c.usuario_id
  from cuentas_por_pagar c
 where c.pagado and c.monto > 0
   and not exists (select 1 from pagos_proveedor p where p.cuenta_id = c.id);

commit;
