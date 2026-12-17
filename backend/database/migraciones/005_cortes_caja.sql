-- =====================================================================
-- CPEI · Migración 005: cierre (corte) de caja por turno.
-- Al terminar su turno, la vendedora cuenta el dinero (efectivo,
-- transferencias, tarjeta), anota las salidas de efectivo y lo que deja de
-- fondo. El sistema guarda lo que debía haber y la diferencia, junto con
-- una foto de las ventas, cobros y movimientos de inventario del turno.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

-- Nuevo folio: CC-0001
alter table contadores drop constraint if exists contadores_clave_check;
alter table contadores add constraint contadores_clave_check
  check (clave in ('pedido', 'recibo', 'entrega', 'compra', 'cuenta', 'item', 'corte'));

create table if not exists cortes_caja (
  id                       uuid primary key default gen_random_uuid(),
  empresa_id               uuid not null references empresas (id) on delete cascade,
  folio                    text not null,
  turno                    text not null default '',
  -- Periodo que cubre: [desde, hasta). El siguiente corte empieza donde termina este.
  desde                    timestamptz not null,
  hasta                    timestamptz not null,
  usuario_id               uuid references usuarios (id) on delete set null,
  usuario_nombre           text not null,
  fondo_inicial            numeric(12, 2) not null default 0 check (fondo_inicial >= 0),
  -- Lo que dice el sistema
  esperado_efectivo        numeric(12, 2) not null,
  esperado_transferencia   numeric(12, 2) not null default 0,
  esperado_tarjeta         numeric(12, 2) not null default 0,
  -- Lo que contó la vendedora
  declarado_efectivo       numeric(12, 2) not null check (declarado_efectivo >= 0),
  declarado_transferencia  numeric(12, 2) not null default 0 check (declarado_transferencia >= 0),
  declarado_tarjeta        numeric(12, 2) not null default 0 check (declarado_tarjeta >= 0),
  -- Gastos o pagos hechos con el efectivo de la caja: [{ "concepto": "…", "monto": 120 }]
  salidas                  jsonb not null default '[]'::jsonb,
  total_salidas            numeric(12, 2) not null default 0 check (total_salidas >= 0),
  -- Efectivo que se queda en la caja para el siguiente turno; el resto se entrega
  fondo_siguiente          numeric(12, 2) not null default 0 check (fondo_siguiente >= 0),
  retiro                   numeric(12, 2) not null default 0 check (retiro >= 0),
  diferencia_efectivo      numeric(12, 2) not null,
  -- Cambios de inventario que la vendedora reporta (mercancía recibida, mermas…)
  notas_inventario         text not null default '',
  observaciones            text not null default '',
  -- Foto de ventas, cobros y movimientos del periodo, tal como estaban al cerrar
  resumen                  jsonb not null,
  creado_en                timestamptz not null default now(),
  unique (empresa_id, folio),
  check (hasta > desde),
  check (fondo_siguiente <= declarado_efectivo)
);
create index if not exists cortes_caja_empresa_idx on cortes_caja (empresa_id, hasta desc);
comment on table cortes_caja is 'Cierre de caja de cada turno: dinero contado contra lo que dice el sistema';

alter table cortes_caja enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table cortes_caja from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table cortes_caja from authenticated;
  end if;
end;
$$;

commit;
