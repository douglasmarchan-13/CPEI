-- =====================================================================
-- CPEI · Migración 001: roles (super_admin / gerente / vendedor),
-- invitaciones, restablecimiento de contraseñas y super admin inicial.
--
-- Para una base que YA tiene datos (creada con schema.sql anterior).
-- No borra nada: solo agrega columnas, tablas, índices y cambia el rol
-- 'admin' por 'gerente'. Todo corre en una transacción: si algo falla,
-- no queda nada a medias.
--
-- Se puede ejecutar más de una vez sin efectos (idempotente).
--
-- IMPORTANTE: el código actual del backend todavía usa el rol 'admin'.
-- Ejecuta esta migración junto con el despliegue del Paso 2 (backend),
-- no antes, o los gerentes perderán acceso a las pantallas de admin.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. USUARIOS: tres roles y super admin sin empresa
-- ---------------------------------------------------------------------

-- El super admin no pertenece a ninguna empresa
alter table usuarios alter column empresa_id drop not null;

-- Roles nuevos. 'admin' pasa a llamarse 'gerente' (mismos permisos y más)
alter table usuarios drop constraint if exists usuarios_rol_check;
update usuarios set rol = 'gerente' where rol = 'admin';
alter table usuarios
  add constraint usuarios_rol_check check (rol in ('super_admin', 'gerente', 'vendedor'));

-- Super admin ⇔ sin empresa. Gerentes y vendedores siempre tienen empresa.
alter table usuarios drop constraint if exists usuarios_empresa_segun_rol_check;
alter table usuarios
  add constraint usuarios_empresa_segun_rol_check check ((rol = 'super_admin') = (empresa_id is null));

-- Obliga a cambiar la contraseña al entrar (usuarios nuevos y contraseñas restablecidas)
alter table usuarios add column if not exists debe_cambiar_password boolean not null default false;

-- Cuándo cambió la contraseña por última vez. Los tokens emitidos antes
-- de esta fecha dejan de valer (cierra las sesiones abiertas al restablecerla).
alter table usuarios add column if not exists password_actualizado_en timestamptz not null default now();

-- Quién dio de alta al usuario (super admin, gerente o la invitación)
alter table usuarios add column if not exists creado_por uuid references usuarios (id) on delete set null;

comment on column usuarios.empresa_id is 'Empresa del usuario. NULL solo para super_admin.';
comment on column usuarios.debe_cambiar_password is 'true = al iniciar sesión se le pide una contraseña nueva antes de usar el sistema';
comment on column usuarios.password_actualizado_en is 'Los tokens con iat anterior a esta fecha se rechazan';

-- ---------------------------------------------------------------------
-- 2. INVITACIONES
--    El gerente invita por correo; la persona abre el enlace, ve su correo
--    y rol (bloqueados) y escribe su nombre y contraseña para activarse.
--    En la base solo se guarda el hash SHA-256 del token, nunca el token.
-- ---------------------------------------------------------------------
create table if not exists invitaciones (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references empresas (id) on delete cascade,
  email         text not null check (position('@' in email) > 1),
  rol           text not null check (rol in ('gerente', 'vendedor')),
  token_hash    text not null unique,
  invitado_por  uuid references usuarios (id) on delete set null,
  expira_en     timestamptz not null,
  aceptada_en   timestamptz,
  -- Usuario que se creó al aceptarla
  usuario_id    uuid references usuarios (id) on delete set null,
  revocada_en   timestamptz,
  creado_en     timestamptz not null default now(),
  check (aceptada_en is null or revocada_en is null),
  check (expira_en > creado_en)
);
-- Solo una invitación pendiente por correo (el correo es único en todo el sistema)
create unique index if not exists invitaciones_pendiente_uq
  on invitaciones (lower(email)) where aceptada_en is null and revocada_en is null;
create index if not exists invitaciones_empresa_idx on invitaciones (empresa_id, creado_en desc);

comment on table invitaciones is 'Invitaciones para unirse a una empresa como gerente o vendedor';
comment on column invitaciones.token_hash is 'SHA-256 (hex) del token que va en el enlace; el token en claro no se guarda';

-- ---------------------------------------------------------------------
-- 3. PASSWORD_RESETS
--    No hay "olvidé mi contraseña" por correo: la restablece el gerente
--    (o el super admin para un gerente), generándola o escribiéndola.
--    Esta tabla es la bitácora de quién restableció a quién y cuándo.
--    La contraseña nunca se guarda aquí.
-- ---------------------------------------------------------------------
create table if not exists password_resets (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references empresas (id) on delete cascade,
  usuario_id        uuid not null references usuarios (id) on delete cascade,
  restablecido_por  uuid references usuarios (id) on delete set null,
  metodo            text not null check (metodo in ('generada', 'manual')),
  creado_en         timestamptz not null default now()
);
create index if not exists password_resets_usuario_idx on password_resets (usuario_id, creado_en desc);
create index if not exists password_resets_empresa_idx on password_resets (empresa_id, creado_en desc);

comment on table password_resets is 'Bitácora de contraseñas restablecidas por un gerente o el super admin';

-- ---------------------------------------------------------------------
-- 4. VENDEDOR EN LAS OPERACIONES
--    No se agrega vendedor_id: pedidos, abonos, entregas, compras y
--    movimientos ya guardan usuario_id (quien registró la operación).
--    Ese es el vendedor. Solo faltan índices para filtrar el dashboard
--    del gerente por vendedor (?vendedor_id=...).
-- ---------------------------------------------------------------------
create index if not exists pedidos_empresa_usuario_fecha_idx on pedidos (empresa_id, usuario_id, fecha desc);
create index if not exists abonos_empresa_usuario_fecha_idx on abonos (empresa_id, usuario_id, fecha desc);

comment on column pedidos.usuario_id is 'Vendedor que levantó el pedido';
comment on column abonos.usuario_id is 'Vendedor que cobró el abono';

-- ---------------------------------------------------------------------
-- 5. SEGURIDAD (Supabase): igual que el resto de las tablas
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['invitaciones', 'password_resets'] loop
    execute format('alter table %I enable row level security', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on table %I from anon', t);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on table %I from authenticated', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. SUPER ADMIN INICIAL
--    ANTES DE EJECUTAR: cambia el correo y la contraseña temporal.
--    Se le pedirá una contraseña nueva en su primer inicio de sesión.
--    Si ya existe un usuario con ese correo, no se toca.
-- ---------------------------------------------------------------------
insert into usuarios (empresa_id, nombre, email, password_hash, rol, debe_cambiar_password)
select null,
       'Super administrador',
       'superadmin@cpei.local',                                              -- ← tu correo
       extensions.crypt('Temporal-CambiaMe-2026', extensions.gen_salt('bf', 10)), -- ← contraseña temporal
       'super_admin',
       true
where not exists (select 1 from usuarios where lower(email) = lower('superadmin@cpei.local'));

commit;

-- =====================================================================
-- REVERTIR (solo si hace falta; ejecútalo a mano)
-- =====================================================================
-- begin;
-- delete from usuarios where rol = 'super_admin';
-- drop table if exists password_resets;
-- drop table if exists invitaciones;
-- drop index if exists pedidos_empresa_usuario_fecha_idx;
-- drop index if exists abonos_empresa_usuario_fecha_idx;
-- alter table usuarios drop constraint if exists usuarios_empresa_segun_rol_check;
-- alter table usuarios drop constraint if exists usuarios_rol_check;
-- update usuarios set rol = 'admin' where rol = 'gerente';
-- alter table usuarios add constraint usuarios_rol_check check (rol in ('admin', 'vendedor'));
-- alter table usuarios drop column if exists creado_por;
-- alter table usuarios drop column if exists password_actualizado_en;
-- alter table usuarios drop column if exists debe_cambiar_password;
-- alter table usuarios alter column empresa_id set not null;
-- commit;
