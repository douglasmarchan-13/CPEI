-- =====================================================================
-- CPEI · Migración 002: recuperación de contraseña por correo.
-- Agrega la tabla recuperaciones y el método 'correo' en la bitácora
-- password_resets. No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

create table if not exists recuperaciones (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references usuarios (id) on delete cascade,
  token_hash  text not null unique,
  expira_en   timestamptz not null,
  usada_en    timestamptz,
  creado_en   timestamptz not null default now()
);
create index if not exists recuperaciones_usuario_idx on recuperaciones (usuario_id, creado_en desc);
comment on table recuperaciones is 'Enlaces para restablecer la contraseña por correo';

alter table password_resets drop constraint if exists password_resets_metodo_check;
alter table password_resets
  add constraint password_resets_metodo_check check (metodo in ('generada', 'manual', 'correo'));

alter table recuperaciones enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table recuperaciones from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table recuperaciones from authenticated;
  end if;
end;
$$;

commit;
