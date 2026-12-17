-- =====================================================================
-- CPEI · Migración 004: clientes.
-- Cada pedido queda ligado a un cliente (quien encarga: nombre, parentesco
-- y WhatsApp). Los pedidos que ya existían se agrupan en clientes por
-- teléfono; los que no tienen teléfono quedan cada uno con su propio cliente.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

create table if not exists clientes (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  nombre          text not null default '',
  parentesco      text not null default '',
  tel             text not null default '' check (tel = '' or tel ~ '^[0-9]{10}$'),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create unique index if not exists clientes_tel_uq on clientes (empresa_id, tel) where tel <> '';
create index if not exists clientes_empresa_idx on clientes (empresa_id, nombre);
comment on table clientes is 'Quien encarga los pedidos (papá, mamá, tutor); se identifica por su WhatsApp';

alter table pedidos add column if not exists cliente_id uuid references clientes (id) on delete set null;
create index if not exists pedidos_cliente_idx on pedidos (cliente_id, fecha desc);

drop trigger if exists clientes_actualizado_en on clientes;
create trigger clientes_actualizado_en before update on clientes
  for each row execute function tocar_actualizado_en();

-- Clientes con teléfono: uno por (empresa, tel), con los datos del pedido más reciente
insert into clientes (empresa_id, nombre, parentesco, tel, creado_en)
select distinct on (empresa_id, tel) empresa_id, tutor, parentesco, tel,
       min(fecha) over (partition by empresa_id, tel)
  from pedidos
 where tel <> '' and cliente_id is null
 order by empresa_id, tel, fecha desc
on conflict (empresa_id, tel) where tel <> '' do nothing;

update pedidos p set cliente_id = c.id
  from clientes c
 where p.cliente_id is null and p.tel <> '' and c.empresa_id = p.empresa_id and c.tel = p.tel;

-- Pedidos sin teléfono: un cliente por pedido
do $$
declare
  r record;
  nuevo uuid;
begin
  for r in select id, empresa_id, tutor, parentesco, fecha from pedidos where cliente_id is null loop
    insert into clientes (empresa_id, nombre, parentesco, tel, creado_en)
    values (r.empresa_id, r.tutor, r.parentesco, '', r.fecha) returning id into nuevo;
    update pedidos set cliente_id = nuevo where id = r.id;
  end loop;
end;
$$;

alter table clientes enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table clientes from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table clientes from authenticated;
  end if;
end;
$$;

commit;
