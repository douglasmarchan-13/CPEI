-- =====================================================================
-- CPEI · Esquema de base de datos (PostgreSQL 15+ / Supabase)
--
-- Cómo usarlo en Supabase:
--   1. Abre tu proyecto → SQL Editor → New query.
--   2. Pega este archivo completo y ejecútalo (Run).
--   3. Después ejecuta seed.sql para cargar la empresa de prueba.
--
-- Es multiempresa: cada tabla de negocio lleva empresa_id, y la API
-- filtra todo por la empresa del usuario que inició sesión.
--
-- Seguridad: la API se conecta con el usuario "postgres" (dueño de las
-- tablas). Se activa RLS en todas las tablas SIN políticas y se quitan
-- los permisos a los roles anon/authenticated, para que nadie pueda leer
-- ni escribir los datos a través de la API pública de Supabase (PostgREST)
-- con la llave anónima.
--
-- Este script borra y vuelve a crear las tablas: ejecútalo solo al
-- instalar, no en una base con datos reales.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Limpieza (orden inverso a las dependencias)
-- ---------------------------------------------------------------------
drop table if exists bitacora cascade;
drop table if exists cortes_caja cascade;
drop table if exists recuperaciones cascade;
drop table if exists password_resets cascade;
drop table if exists invitaciones cascade;
drop table if exists compra_renglones cascade;
drop table if exists compras cascade;
drop table if exists pagos_proveedor cascade;
drop table if exists cuentas_por_pagar cascade;
drop table if exists proveedores cascade;
drop table if exists entrega_items cascade;
drop table if exists entregas cascade;
drop table if exists abonos cascade;
drop table if exists pedido_items cascade;
drop table if exists pedidos cascade;
drop table if exists clientes cascade;
drop table if exists movimientos_inventario cascade;
drop table if exists existencias cascade;
drop table if exists inventario_items cascade;
drop table if exists prendas cascade;
drop table if exists escuelas cascade;
drop table if exists contadores cascade;
drop table if exists usuarios cascade;
drop table if exists empresas cascade;
drop function if exists siguiente_folio(uuid, text, bigint);
drop function if exists tocar_actualizado_en();

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------

-- Mantiene actualizado_en al día en cada UPDATE
create function tocar_actualizado_en() returns trigger
language plpgsql as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- =====================================================================
-- EMPRESAS Y USUARIOS
-- =====================================================================

create table empresas (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null check (length(trim(nombre)) > 0),
  direccion       text not null default '',
  telefono        text not null default '',
  rfc             text not null default '',
  zona_horaria    text not null default 'America/Mexico_City',
  -- Aviso de poco inventario: piezas libres (existencia - apartadas) con las que se avisa
  minimo_existencias integer not null default 3 constraint empresas_minimo_existencias_check check (minimo_existencias between 0 and 999),
  -- WhatsApp (10 dígitos) al que se manda el corte de caja; vacío = elegir contacto
  whatsapp_gerente text not null default '' constraint empresas_whatsapp_gerente_check check (whatsapp_gerente ~ '^([0-9]{10})?$'),
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
comment on table empresas is 'Cada tienda (cliente del sistema). Sus datos salen en el ticket y en WhatsApp.';

-- Roles:
--   super_admin  administra empresas y sus gerentes; no tiene empresa ni entra a la operación
--   gerente      todo lo de su empresa + usuarios, catálogo y métricas por vendedor
--   vendedor     la operación diaria de su empresa (pedidos, abonos, entregas, inventario…)
create table usuarios (
  id                       uuid primary key default gen_random_uuid(),
  empresa_id               uuid references empresas (id) on delete cascade,
  nombre                   text not null check (length(trim(nombre)) > 0),
  email                    text not null check (position('@' in email) > 1),
  password_hash            text not null,
  rol                      text not null default 'vendedor',
  activo                   boolean not null default true,
  debe_cambiar_password    boolean not null default false,
  password_actualizado_en  timestamptz not null default now(),
  creado_por               uuid references usuarios (id) on delete set null,
  ultimo_acceso            timestamptz,
  creado_en                timestamptz not null default now(),
  actualizado_en           timestamptz not null default now(),
  constraint usuarios_rol_check check (rol in ('super_admin', 'gerente', 'vendedor')),
  constraint usuarios_empresa_segun_rol_check check ((rol = 'super_admin') = (empresa_id is null))
);
create unique index usuarios_email_uq on usuarios (lower(email));
create index usuarios_empresa_idx on usuarios (empresa_id);
comment on column usuarios.empresa_id is 'Empresa del usuario. NULL solo para super_admin.';
comment on column usuarios.password_hash is 'Hash bcrypt de la contraseña';
comment on column usuarios.debe_cambiar_password is 'true = al iniciar sesión se le pide una contraseña nueva antes de usar el sistema';
comment on column usuarios.password_actualizado_en is 'Los tokens con iat anterior a esta fecha se rechazan';

-- Invitaciones: el gerente invita; la persona abre el enlace y elige nombre y contraseña.
-- Solo se guarda el hash SHA-256 del token, nunca el token.
create table invitaciones (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references empresas (id) on delete cascade,
  email         text not null check (position('@' in email) > 1),
  rol           text not null check (rol in ('gerente', 'vendedor')),
  token_hash    text not null unique,
  invitado_por  uuid references usuarios (id) on delete set null,
  expira_en     timestamptz not null,
  aceptada_en   timestamptz,
  usuario_id    uuid references usuarios (id) on delete set null,
  revocada_en   timestamptz,
  creado_en     timestamptz not null default now(),
  check (aceptada_en is null or revocada_en is null),
  check (expira_en > creado_en)
);
create unique index invitaciones_pendiente_uq
  on invitaciones (empresa_id, lower(email)) where aceptada_en is null and revocada_en is null;
create index invitaciones_empresa_idx on invitaciones (empresa_id, creado_en desc);
comment on table invitaciones is 'Invitaciones para unirse a una empresa como gerente o vendedor';
comment on column invitaciones.token_hash is 'SHA-256 (hex) del token que va en el enlace; el token en claro no se guarda';

-- Bitácora de contraseñas restablecidas por un gerente o el super admin (nunca guarda la contraseña)
create table password_resets (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references empresas (id) on delete cascade,
  usuario_id        uuid not null references usuarios (id) on delete cascade,
  restablecido_por  uuid references usuarios (id) on delete set null,
  metodo            text not null check (metodo in ('generada', 'manual', 'correo')),
  creado_en         timestamptz not null default now()
);
create index password_resets_usuario_idx on password_resets (usuario_id, creado_en desc);
create index password_resets_empresa_idx on password_resets (empresa_id, creado_en desc);
comment on table password_resets is 'Bitácora de contraseñas restablecidas por un gerente o el super admin';

-- "¿Olvidaste tu contraseña?": enlace de un solo uso que llega por correo (solo se guarda el hash del token)
create table recuperaciones (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references usuarios (id) on delete cascade,
  token_hash  text not null unique,
  expira_en   timestamptz not null,
  usada_en    timestamptz,
  creado_en   timestamptz not null default now()
);
create index recuperaciones_usuario_idx on recuperaciones (usuario_id, creado_en desc);
comment on table recuperaciones is 'Enlaces para restablecer la contraseña por correo';

-- Folios consecutivos por empresa (pedido P-1041, recibo R-1202, compra C-0001…)
create table contadores (
  empresa_id  uuid not null references empresas (id) on delete cascade,
  clave       text not null check (clave in ('pedido', 'recibo', 'entrega', 'compra', 'cuenta', 'item', 'corte')),
  siguiente   bigint not null check (siguiente > 0),
  primary key (empresa_id, clave)
);

-- Devuelve el siguiente folio y lo reserva (seguro con varios usuarios a la vez:
-- el UPDATE bloquea la fila hasta que termina la transacción).
create function siguiente_folio(p_empresa uuid, p_clave text, p_inicio bigint default 1)
returns bigint
language sql as $$
  insert into contadores as c (empresa_id, clave, siguiente)
  values (p_empresa, p_clave, p_inicio + 1)
  on conflict (empresa_id, clave) do update set siguiente = c.siguiente + 1
  returning c.siguiente - 1;
$$;

-- =====================================================================
-- CATÁLOGO: ESCUELAS Y PRENDAS
-- =====================================================================

create table escuelas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  clave           text not null check (clave ~ '^[a-z0-9-]{1,20}$'),
  nombre          text not null check (length(trim(nombre)) > 0),
  corto           text not null,
  -- Clases de Tailwind para la etiqueta de la escuela en el frontend
  chip            text not null default 'bg-slate-100 text-slate-800',
  punto           text not null default 'bg-slate-500',
  orden           integer not null default 0,
  activa          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (empresa_id, clave),
  unique (empresa_id, id)
);

create table prendas (
  id                 uuid primary key default gen_random_uuid(),
  empresa_id         uuid not null references empresas (id) on delete cascade,
  clave              text not null check (clave ~ '^[a-zA-Z0-9-]{1,30}$'),
  nombre             text not null check (length(trim(nombre)) > 0),
  -- Cuánto sube el precio por cada talla arriba de la 4 (más tela)
  aumento_por_talla  numeric(12, 2) not null default 10 check (aumento_por_talla >= 0),
  activa             boolean not null default true,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  unique (empresa_id, clave),
  unique (empresa_id, nombre),
  unique (empresa_id, id)
);

-- =====================================================================
-- INVENTARIO
-- =====================================================================

-- Una prenda de una escuela (ej. "Playera polo" de Benito Juárez)
create table inventario_items (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  clave           text not null,
  escuela_id      uuid not null,
  prenda_id       uuid not null,
  -- Precio de la talla más chica; las demás suman prendas.aumento_por_talla por talla
  precio          numeric(12, 2) not null check (precio >= 0),
  -- Último costo de compra por pieza (se actualiza con cada compra)
  costo           numeric(12, 2) check (costo >= 0),
  -- Mínimo propio para el aviso de poco inventario (null = el de la empresa)
  minimo          integer constraint inventario_items_minimo_check check (minimo is null or minimo between 0 and 999),
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (empresa_id, clave),
  unique (escuela_id, prenda_id),
  foreign key (empresa_id, escuela_id) references escuelas (empresa_id, id) deferrable initially deferred,
  foreign key (empresa_id, prenda_id) references prendas (empresa_id, id) deferrable initially deferred
);

-- Existencia física por talla. Solo cambia a través de un movimiento del kárdex.
create table existencias (
  item_id     uuid not null references inventario_items (id) on delete cascade,
  talla       smallint not null check (talla in (4, 6, 8, 10, 12, 14)),
  existencia  integer not null default 0 check (existencia >= 0),
  primary key (item_id, talla)
);

-- Kárdex: cada cambio de existencia queda registrado
--   entrada    compra a proveedor o llegada del taller (suma)
--   ajuste     conteo físico, merma, daño, compra cancelada (suma o resta)
--   salida     prendas entregadas al cliente (resta)
--   devolucion se deshizo una entrega (suma)
create table movimientos_inventario (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references empresas (id) on delete cascade,
  item_id     uuid not null references inventario_items (id) on delete cascade,
  talla       smallint not null check (talla in (4, 6, 8, 10, 12, 14)),
  tipo        text not null check (tipo in ('entrada', 'ajuste', 'salida', 'devolucion')),
  cantidad    integer not null check (cantidad <> 0),
  existencia  integer not null check (existencia >= 0),
  motivo      text not null,
  referencia  text,
  fecha       timestamptz not null default now(),
  usuario_id  uuid references usuarios (id) on delete set null,
  -- Orden en que se registraron (desempata movimientos con la misma fecha)
  secuencia   bigint generated always as identity,
  check (
    (tipo in ('entrada', 'devolucion') and cantidad > 0)
    or (tipo = 'salida' and cantidad < 0)
    or tipo = 'ajuste'
  )
);
create index movimientos_item_idx on movimientos_inventario (item_id, fecha desc, secuencia desc);
create index movimientos_empresa_idx on movimientos_inventario (empresa_id, fecha desc, secuencia desc);

-- =====================================================================
-- PEDIDOS, ABONOS Y ENTREGAS
-- =====================================================================

-- Quien encarga los pedidos; se identifica por su WhatsApp
create table clientes (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  nombre          text not null default '',
  parentesco      text not null default '',
  tel             text not null default '' check (tel = '' or tel ~ '^[0-9]{10}$'),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create unique index clientes_tel_uq on clientes (empresa_id, tel) where tel <> '';
create index clientes_empresa_idx on clientes (empresa_id, nombre);
comment on table clientes is 'Quien encarga los pedidos (papá, mamá, tutor); se identifica por su WhatsApp';

create table pedidos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  folio           text not null,
  alumno          text not null check (length(trim(alumno)) > 0),
  tutor           text not null default '',
  parentesco      text not null default '',
  -- WhatsApp a 10 dígitos (México) o vacío
  tel             text not null default '' check (tel = '' or tel ~ '^[0-9]{10}$'),
  escuela_id      uuid not null,
  grado           text not null default '',
  fecha           timestamptz not null default now(),
  usuario_id      uuid references usuarios (id) on delete set null,
  cliente_id      uuid references clientes (id) on delete set null,
  -- Cancelación (null = vigente): ya no aparta inventario ni cuenta como venta
  cancelado_en        timestamptz,
  cancelado_por       uuid references usuarios (id) on delete set null,
  motivo_cancelacion  text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (empresa_id, folio),
  foreign key (empresa_id, escuela_id) references escuelas (empresa_id, id) deferrable initially deferred,
  constraint pedidos_cancelacion_check check (cancelado_en is null or length(trim(coalesce(motivo_cancelacion, ''))) > 0)
);
create index pedidos_empresa_fecha_idx on pedidos (empresa_id, fecha desc);
create index pedidos_escuela_idx on pedidos (escuela_id);
create index pedidos_cliente_idx on pedidos (cliente_id, fecha desc);
create index pedidos_empresa_cancelado_idx on pedidos (empresa_id, cancelado_en) where cancelado_en is not null;
-- Dashboard del gerente filtrado por vendedor
create index pedidos_empresa_usuario_fecha_idx on pedidos (empresa_id, usuario_id, fecha desc);
comment on column pedidos.usuario_id is 'Vendedor que levantó el pedido';

-- Renglón del pedido: prenda + talla + cantidad.
-- cantidad = entregadas + listas (apartadas en tienda) + en_taller (por surtir)
create table pedido_items (
  id               uuid primary key default gen_random_uuid(),
  pedido_id        uuid not null references pedidos (id) on delete cascade,
  -- Posición del renglón dentro del pedido (0, 1, 2…)
  indice           smallint not null check (indice >= 0),
  item_id          uuid references inventario_items (id) deferrable initially deferred,
  -- Nombre de la prenda al momento del pedido
  prenda           text not null,
  talla            smallint not null check (talla in (4, 6, 8, 10, 12, 14)),
  cantidad         integer not null check (cantidad > 0),
  precio_unitario  numeric(12, 2) not null check (precio_unitario >= 0),
  -- Piezas que el cliente ya se llevó
  entregadas       integer not null default 0 check (entregadas >= 0 and entregadas <= cantidad),
  -- Piezas que se mandaron hacer porque no había existencia
  en_taller        integer not null default 0 check (en_taller >= 0 and en_taller <= cantidad),
  unique (pedido_id, indice)
);
create index pedido_items_item_idx on pedido_items (item_id, talla);

create table abonos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references empresas (id) on delete cascade,
  pedido_id   uuid not null references pedidos (id) on delete cascade,
  folio       text not null,
  fecha       timestamptz not null default now(),
  monto       numeric(12, 2) not null check (monto > 0),
  metodo      text not null check (metodo in ('Efectivo', 'Transferencia', 'Tarjeta')),
  usuario_id  uuid references usuarios (id) on delete set null,
  -- Anulación (null = vigente): el dinero se devolvió al cliente
  anulado_en        timestamptz,
  anulado_por       uuid references usuarios (id) on delete set null,
  motivo_anulacion  text,
  unique (empresa_id, folio),
  constraint abonos_anulacion_check check (anulado_en is null or length(trim(coalesce(motivo_anulacion, ''))) > 0)
);
create index abonos_empresa_anulado_idx on abonos (empresa_id, anulado_en) where anulado_en is not null;
create index abonos_pedido_idx on abonos (pedido_id, fecha);
create index abonos_empresa_fecha_idx on abonos (empresa_id, fecha desc);
create index abonos_empresa_usuario_fecha_idx on abonos (empresa_id, usuario_id, fecha desc);
comment on column abonos.usuario_id is 'Vendedor que cobró el abono';

create table entregas (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references empresas (id) on delete cascade,
  pedido_id   uuid not null references pedidos (id) on delete cascade,
  folio       text not null,
  fecha       timestamptz not null default now(),
  nota        text not null default '',
  usuario_id  uuid references usuarios (id) on delete set null,
  unique (empresa_id, folio)
);
create index entregas_pedido_idx on entregas (pedido_id, fecha);

create table entrega_items (
  id              uuid primary key default gen_random_uuid(),
  entrega_id      uuid not null references entregas (id) on delete cascade,
  pedido_item_id  uuid not null references pedido_items (id) on delete cascade,
  -- Posición del renglón dentro del pedido
  indice          smallint not null,
  prenda          text not null,
  talla           smallint not null check (talla in (4, 6, 8, 10, 12, 14)),
  cantidad        integer not null check (cantidad > 0),
  -- Piezas que realmente se descontaron del inventario
  descontadas     integer not null check (descontadas >= 0 and descontadas <= cantidad)
);
create index entrega_items_entrega_idx on entrega_items (entrega_id);

-- =====================================================================
-- PROVEEDORES Y CUENTAS POR PAGAR
-- =====================================================================

create table proveedores (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  nombre          text not null check (length(trim(nombre)) > 0),
  contacto        text,
  tel             text,
  ciudad          text,
  rfc             text,
  banco           text,
  clabe           text check (clabe is null or clabe ~ '^[0-9]{18}$'),
  credito         text,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (empresa_id, nombre),
  unique (empresa_id, id)
);

create table cuentas_por_pagar (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references empresas (id) on delete cascade,
  folio           text not null,
  proveedor_id    uuid not null,
  -- 'Prendas' = mercancía terminada; solo la genera el módulo de Compras
  tipo            text not null check (tipo in ('Telas', 'Maquila', 'Bordado', 'Tejido', 'Avíos', 'Prendas')),
  concepto        text not null,
  factura         text not null default 'S/N',
  monto           numeric(12, 2) not null check (monto >= 0),
  fecha_compra    timestamptz not null,
  vence           timestamptz not null,
  pagado          boolean not null default false,
  fecha_pago      timestamptz,
  notas           text,
  usuario_id      uuid references usuarios (id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (empresa_id, folio),
  foreign key (empresa_id, proveedor_id) references proveedores (empresa_id, id) deferrable initially deferred,
  check (pagado = (fecha_pago is not null))
);
create index cuentas_empresa_vence_idx on cuentas_por_pagar (empresa_id, pagado, vence);

-- Pagos (totales o parciales) a una cuenta por pagar. La cuenta queda pagada
-- cuando los pagos vigentes cubren el monto. Un pago equivocado se anula con motivo.
create table pagos_proveedor (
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
create index pagos_proveedor_cuenta_idx on pagos_proveedor (cuenta_id);
create index pagos_proveedor_empresa_fecha_idx on pagos_proveedor (empresa_id, fecha);
create index pagos_proveedor_caja_idx on pagos_proveedor (empresa_id, creado_en) where de_caja;
comment on table pagos_proveedor is 'Pagos (totales o parciales) a una cuenta por pagar. anulado_en = no cuenta.';

-- =====================================================================
-- COMPRAS DE MERCANCÍA
-- =====================================================================

create table compras (
  id                  uuid primary key default gen_random_uuid(),
  empresa_id          uuid not null references empresas (id) on delete cascade,
  folio               text not null,
  fecha               timestamptz not null,
  proveedor_id        uuid not null,
  factura             text not null default 'S/N',
  total               numeric(12, 2) not null check (total >= 0),
  pago                text not null check (pago in ('contado', 'credito')),
  -- Cuenta por pagar generada en Proveedores (se borra si se cancela la compra)
  cuenta_id           uuid references cuentas_por_pagar (id) on delete set null,
  notas               text,
  -- Fecha en que se canceló (la mercancía se retiró del inventario)
  cancelada           timestamptz,
  motivo_cancelacion  text,
  usuario_id          uuid references usuarios (id) on delete set null,
  creado_en           timestamptz not null default now(),
  unique (empresa_id, folio),
  foreign key (empresa_id, proveedor_id) references proveedores (empresa_id, id) deferrable initially deferred
);
create index compras_empresa_fecha_idx on compras (empresa_id, fecha desc);

create table compra_renglones (
  id              uuid primary key default gen_random_uuid(),
  compra_id       uuid not null references compras (id) on delete cascade,
  orden           smallint not null default 0,
  item_id         uuid not null references inventario_items (id) deferrable initially deferred,
  talla           smallint not null check (talla in (4, 6, 8, 10, 12, 14)),
  cantidad        integer not null check (cantidad > 0),
  costo_unitario  numeric(12, 2) not null check (costo_unitario > 0)
);
create index compra_renglones_compra_idx on compra_renglones (compra_id);

-- =====================================================================
-- CIERRE (CORTE) DE CAJA
-- =====================================================================

-- Al terminar su turno, la vendedora cuenta el dinero y el sistema lo compara
-- con lo cobrado. Cada corte empieza donde terminó el anterior.
create table cortes_caja (
  id                       uuid primary key default gen_random_uuid(),
  empresa_id               uuid not null references empresas (id) on delete cascade,
  folio                    text not null,
  turno                    text not null default '',
  -- Periodo que cubre: [desde, hasta)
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
create index cortes_caja_empresa_idx on cortes_caja (empresa_id, hasta desc);

-- =====================================================================
-- BITÁCORA DE AUDITORÍA (quién cambió qué y cuándo; solo se agrega)
-- =====================================================================
create table bitacora (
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
  -- Lo que pasó, en español
  resumen         text not null,
  -- Datos enviados (sin contraseñas ni tokens) y cambios { campo: [antes, después] }
  detalle         jsonb not null default '{}'::jsonb
);
comment on table bitacora is 'Auditoría: quién cambió qué y cuándo. Solo se agrega.';
create index bitacora_empresa_fecha_idx on bitacora (empresa_id, fecha desc, id desc);
create index bitacora_empresa_usuario_idx on bitacora (empresa_id, usuario_id, fecha desc);
create index bitacora_empresa_categoria_idx on bitacora (empresa_id, categoria, fecha desc);
comment on table cortes_caja is 'Cierre de caja de cada turno: dinero contado contra lo que dice el sistema';

-- =====================================================================
-- TRIGGERS DE actualizado_en
-- =====================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'empresas', 'usuarios', 'escuelas', 'prendas', 'inventario_items',
    'clientes', 'pedidos', 'proveedores', 'cuentas_por_pagar'
  ] loop
    execute format(
      'create trigger %I_actualizado_en before update on %I for each row execute function tocar_actualizado_en()',
      t, t
    );
  end loop;
end;
$$;

-- =====================================================================
-- SEGURIDAD (Supabase)
-- =====================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'empresas', 'usuarios', 'contadores', 'escuelas', 'prendas', 'inventario_items',
    'existencias', 'movimientos_inventario', 'clientes', 'pedidos', 'pedido_items', 'abonos',
    'entregas', 'entrega_items', 'proveedores', 'cuentas_por_pagar', 'compras',
    'compra_renglones', 'invitaciones', 'password_resets', 'recuperaciones', 'cortes_caja'
  ] loop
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

-- Las funciones son ejecutables por todos de forma predeterminada; esta no debe
-- poder llamarse desde la API pública.
revoke all on function siguiente_folio(uuid, text, bigint) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function siguiente_folio(uuid, text, bigint) from anon, authenticated;
  end if;
end;
$$;

-- =====================================================================
-- SUPER ADMIN INICIAL
-- ANTES DE EJECUTAR EN PRODUCCIÓN: cambia el correo y la contraseña temporal.
-- Se le pedirá una contraseña nueva en su primer inicio de sesión.
-- Desde su panel crea las empresas y el gerente inicial de cada una.
-- =====================================================================
insert into usuarios (empresa_id, nombre, email, password_hash, rol, debe_cambiar_password)
select null,
       'Super administrador',
       'superadmin@cpei.local',
       extensions.crypt('Temporal-CambiaMe-2026', extensions.gen_salt('bf', 10)),
       'super_admin',
       true
where not exists (select 1 from usuarios where lower(email) = lower('superadmin@cpei.local'));
