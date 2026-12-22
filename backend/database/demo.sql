-- =====================================================================
-- CPEI · Empresa DEMO para presentaciones comerciales
-- "Uniformes Escolares Colibrí" (datos ficticios)
--
-- Tres meses de operación de una tienda de uniformes sana: 4 escuelas,
-- 7 prendas, 17 artículos de inventario, 6 proveedores, ~40 clientes,
-- 49 pedidos con sus abonos, entregas y piezas de taller, 6 compras,
-- cuentas por pagar con pagos, ajustes de inventario, cortes de caja
-- por turno y la bitácora de auditoría.
--
-- Las fechas se calculan a partir de HOY (hora de Ciudad de México): la
-- demo siempre se ve reciente. Hoy hay un turno abierto con ventas.
--
-- Coherencia: el script NO escribe cifras a mano. Repite las reglas de
-- la API (kárdex, apartado de piezas, taller, saldo, corte de caja) en
-- orden cronológico, así existencias, saldos y cortes cuadran al
-- centavo. Al final revisa los invariantes; si algo no cuadra, aborta
-- y no deja nada a medias (todo va en una transacción).
--
-- Impuestos: el sistema maneja precios finales (IVA incluido); no hay
-- columnas de impuestos que llenar.
--
-- Requisitos: schema.sql (o todas las migraciones hasta la 010).
-- Idempotente: borra la empresa demo (y todo lo suyo) y la vuelve a
-- crear. No toca ninguna otra empresa. Ejecútalo cuantas veces quieras.
--
--   psql "$DATABASE_URL" -f database/demo.sql
--   (o pégalo en Supabase → SQL Editor → Run)
--
-- Usuarios (contraseña de todos: Demo2026!)
--   admin@cpei-demo.test                  super admin (panel de empresas)
--   laura.mendez@uniformescolibri.test    gerente
--   carlos.ruiz@uniformescolibri.test     vendedor (turno matutino)
--   daniela.soto@uniformescolibri.test    vendedor (turno vespertino)
--
-- Nunca lo ejecutes con correos reales: los dominios .test no reciben correo.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Identidad de la demo
-- ---------------------------------------------------------------------
create function pg_temp.e() returns uuid
language sql immutable as $$ select 'c0de0000-0000-4000-8000-000000c011b1'::uuid $$;

create function pg_temp.tz() returns text
language sql immutable as $$ select 'America/Mexico_City'::text $$;

-- f(-16, '11:20') = hace 16 días a las 11:20 (hora de México).
-- Lo de hoy nunca queda en el futuro: se recorre a hace 3 minutos.
create function pg_temp.f(p_dias integer, p_hora time)
returns timestamptz
language sql stable as $$
  select case when p_dias >= 0 then least(x.t, now() - interval '3 minutes') else x.t end
  from (select (((now() at time zone pg_temp.tz())::date + p_dias) + p_hora) at time zone pg_temp.tz() as t) x
$$;

-- Fecha límite "de calendario" (a las 10:00, como la captura el frontend)
create function pg_temp.dia_mas(p_fecha timestamptz, p_dias integer)
returns timestamptz
language sql stable as $$
  select (((p_fecha at time zone pg_temp.tz())::date + p_dias) + time '10:00') at time zone pg_temp.tz()
$$;

-- Fecha en JSON igual que JSON.stringify(Date): 2026-12-01T17:20:00.000Z
create function pg_temp.js(p timestamptz)
returns text
language sql immutable as $$
  select to_char(p at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- $1,260 o $1,260.50 (igual que la bitácora de la API)
create function pg_temp.dinero(p numeric)
returns text
language sql immutable as $$
  select '$' || case when p % 1 = 0 then to_char(p, 'FM999,999,990') else to_char(p, 'FM999,999,990.00') end
$$;

create function pg_temp.piezas(p integer)
returns text
language sql immutable as $$ select p || case when p = 1 then ' pieza' else ' piezas' end $$;

-- ---------------------------------------------------------------------
-- Limpieza: solo la empresa demo (cascada a todo lo suyo)
-- ---------------------------------------------------------------------
create temp table demo_u (clave text primary key, nombre text not null, email text not null, rol text not null, id uuid) on commit drop;
insert into demo_u (clave, nombre, email, rol) values
  ('laura',   'Laura Méndez Ortega', 'laura.mendez@uniformescolibri.test', 'gerente'),
  ('carlos',  'Carlos Ruiz Peña',    'carlos.ruiz@uniformescolibri.test',  'vendedor'),
  ('daniela', 'Daniela Soto Vargas', 'daniela.soto@uniformescolibri.test', 'vendedor');

delete from empresas where id = pg_temp.e();

do $$
declare v text;
begin
  select string_agg(u.email, ', ') into v
    from usuarios u join demo_u d on lower(d.email) = lower(u.email);
  if v is not null then
    raise exception 'Estos correos de la demo ya los usa otra empresa: %. No se cambió nada.', v;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Empresa y usuarios
-- ---------------------------------------------------------------------
insert into empresas (id, nombre, direccion, telefono, rfc, zona_horaria, minimo_existencias, whatsapp_gerente, creado_en)
values (pg_temp.e(), 'Uniformes Escolares Colibrí', 'Av. Constituyentes 418, Col. Centro, Querétaro, Qro.', '442 213 4870',
        'UEC190514QK7', pg_temp.tz(), 3, '', pg_temp.f(-95, '09:00'));

-- Super admin de la demo: se crea o se le restablece la contraseña
insert into usuarios (empresa_id, nombre, email, password_hash, rol, creado_en, password_actualizado_en)
values (null, 'Administrador de la plataforma', 'admin@cpei-demo.test',
        extensions.crypt('Demo2026!', extensions.gen_salt('bf', 10)), 'super_admin',
        pg_temp.f(-96, '09:00'), date_trunc('second', now()) - interval '1 second')
on conflict ((lower(email))) do update
  set password_hash = excluded.password_hash, activo = true, debe_cambiar_password = false,
      password_actualizado_en = excluded.password_actualizado_en
  where usuarios.rol = 'super_admin';

insert into usuarios (empresa_id, nombre, email, password_hash, rol, creado_por, creado_en, password_actualizado_en, ultimo_acceso)
select pg_temp.e(), d.nombre, d.email, extensions.crypt('Demo2026!', extensions.gen_salt('bf', 10)), d.rol,
       (select id from usuarios where lower(email) = 'admin@cpei-demo.test'),
       pg_temp.f(case d.clave when 'laura' then -95 else -94 end, '09:30'),
       date_trunc('second', now()) - interval '1 second',
       case d.clave when 'laura' then now() - interval '25 minutes'
                    when 'carlos' then now() - interval '2 hours'
                    else now() - interval '19 hours' end
from demo_u d;

update demo_u d set id = u.id from usuarios u where lower(u.email) = lower(d.email);
-- Los vendedores los dio de alta la gerente
update usuarios set creado_por = (select id from demo_u where clave = 'laura')
 where id in (select id from demo_u where rol = 'vendedor');

create function pg_temp.uid(p text) returns uuid
language sql as $$ select id from demo_u where clave = p $$;
create function pg_temp.unom(p text) returns text
language sql as $$ select nombre from demo_u where clave = p $$;

-- ---------------------------------------------------------------------
-- Utilidades de la simulación
-- ---------------------------------------------------------------------
create temp table demo_folios (clave text primary key, n bigint not null) on commit drop;
insert into demo_folios values ('pedido', 1001), ('recibo', 1001), ('entrega', 1), ('compra', 1), ('cuenta', 1), ('corte', 1);

-- Mismo formato que database/folios.ts
create function pg_temp.folio(p_clave text) returns text
language plpgsql as $$
declare v bigint;
begin
  update demo_folios set n = n + 1 where clave = p_clave returning n - 1 into v;
  return case p_clave
    when 'pedido'  then 'P-' || v
    when 'recibo'  then 'R-' || v
    when 'entrega' then 'E-' || lpad(v::text, 4, '0')
    when 'compra'  then 'C-' || lpad(v::text, 4, '0')
    when 'cuenta'  then 'CP-' || lpad(v::text, 4, '0')
    when 'corte'   then 'CC-' || lpad(v::text, 4, '0')
  end;
end;
$$;

create function pg_temp.log(p_fecha timestamptz, p_quien text, p_categoria text, p_accion text, p_ref text, p_resumen text)
returns void
language sql as $$
  insert into bitacora (empresa_id, usuario_id, usuario_nombre, fecha, categoria, accion, referencia, resumen)
  values (pg_temp.e(), pg_temp.uid(p_quien), pg_temp.unom(p_quien), p_fecha, p_categoria, p_accion, coalesce(p_ref, ''), p_resumen)
$$;

create function pg_temp.item(p_escuela text, p_prenda text) returns uuid
language plpgsql as $$
declare v uuid;
begin
  select ii.id into v
    from inventario_items ii
    join escuelas es on es.id = ii.escuela_id
    join prendas pr on pr.id = ii.prenda_id
   where ii.empresa_id = pg_temp.e() and es.clave = p_escuela and pr.clave = p_prenda;
  if v is null then raise exception 'No hay % a la venta en la escuela %', p_prenda, p_escuela; end if;
  return v;
end;
$$;

-- Kárdex: la existencia solo cambia por aquí y nunca queda en negativo
create function pg_temp.mover(p_item uuid, p_talla integer, p_tipo text, p_cant integer, p_motivo text,
                              p_fecha timestamptz, p_ref text, p_quien text)
returns integer
language plpgsql as $$
declare v_antes integer; v_despues integer;
begin
  select existencia into v_antes from existencias where item_id = p_item and talla = p_talla;
  v_despues := coalesce(v_antes, 0) + p_cant;
  if v_despues < 0 then
    raise exception 'No hay existencia para mover % piezas (item %, T%)', p_cant, p_item, p_talla;
  end if;
  insert into existencias (item_id, talla, existencia) values (p_item, p_talla, v_despues)
    on conflict (item_id, talla) do update set existencia = excluded.existencia;
  insert into movimientos_inventario (empresa_id, item_id, talla, tipo, cantidad, existencia, motivo, referencia, fecha, usuario_id)
  values (pg_temp.e(), p_item, p_talla, p_tipo, p_cant, v_despues, p_motivo, p_ref, p_fecha, pg_temp.uid(p_quien));
  return p_cant;
end;
$$;

-- Piezas en tienda apartadas para pedidos vigentes (igual que KardexService.apartadas)
create function pg_temp.apartadas(p_item uuid, p_talla integer) returns integer
language sql as $$
  select coalesce(sum(greatest(0, (pi.cantidad - pi.entregadas) - least(pi.en_taller, pi.cantidad - pi.entregadas))), 0)::int
    from pedido_items pi join pedidos p on p.id = pi.pedido_id
   where pi.item_id = p_item and pi.talla = p_talla and p.cancelado_en is null
$$;

create function pg_temp.total(p uuid) returns numeric
language sql as $$ select coalesce(sum(cantidad * precio_unitario), 0) from pedido_items where pedido_id = p $$;
create function pg_temp.abonado(p uuid) returns numeric
language sql as $$ select coalesce(sum(monto), 0) from abonos where pedido_id = p and anulado_en is null $$;
create function pg_temp.saldo(p uuid) returns numeric
language sql as $$ select case when (select cancelado_en from pedidos where id = p) is null then pg_temp.total(p) - pg_temp.abonado(p) else 0 end $$;
create function pg_temp.valor_entregado(p uuid) returns numeric
language sql as $$ select coalesce(sum(entregadas * precio_unitario), 0) from pedido_items where pedido_id = p $$;

-- Monto de un abono o pago: 'resto' (lo que falta), '50%' (redondeado a $50) o una cantidad fija
create function pg_temp.monto(p_spec text, p_base numeric, p_saldo numeric) returns numeric
language sql immutable as $$
  select case
    when p_spec = 'resto' or p_spec = '100%' then p_saldo
    when p_spec like '%\%' then floor(p_base * replace(p_spec, '%', '')::numeric / 100 / 50) * 50
    else p_spec::numeric
  end
$$;

create temp table demo_pedidos (k text primary key, id uuid not null, folio text not null) on commit drop;
create temp table demo_cuentas (k text primary key, id uuid not null, folio text not null) on commit drop;

-- Entrega las piezas listas (apartadas en tienda) del pedido y las descuenta del inventario
create function pg_temp.entregar(p_ped uuid, p_fecha timestamptz, p_quien text, p_nota text) returns integer
language plpgsql as $$
declare v_ent uuid; v_pfolio text; v_alumno text; r record; v_total integer := 0;
begin
  select folio, alumno into v_pfolio, v_alumno from pedidos where id = p_ped;
  for r in
    select id, indice, item_id, prenda, talla, (cantidad - entregadas) - least(en_taller, cantidad - entregadas) as listas
      from pedido_items where pedido_id = p_ped order by indice
  loop
    continue when r.listas <= 0;
    if v_ent is null then
      insert into entregas (empresa_id, pedido_id, folio, fecha, nota, usuario_id)
      values (pg_temp.e(), p_ped, pg_temp.folio('entrega'), p_fecha, p_nota, pg_temp.uid(p_quien))
      returning id into v_ent;
    end if;
    perform pg_temp.mover(r.item_id, r.talla, 'salida', -r.listas, 'Entrega a ' || v_alumno, p_fecha, v_pfolio, p_quien);
    update pedido_items set entregadas = entregadas + r.listas where id = r.id;
    insert into entrega_items (entrega_id, pedido_item_id, indice, prenda, talla, cantidad, descontadas)
    values (v_ent, r.id, r.indice, r.prenda, r.talla, r.listas, r.listas);
    v_total := v_total + r.listas;
  end loop;
  -- Operación sana: el cliente nunca se lleva más de lo que ha pagado
  if pg_temp.valor_entregado(p_ped) > pg_temp.abonado(p_ped) then
    raise exception 'La entrega del pedido % excede lo abonado', v_pfolio;
  end if;
  return v_total;
end;
$$;

-- Pedido nuevo (PedidosService.crear): precio por talla, piezas por surtir según
-- la existencia libre, cliente por WhatsApp, anticipo y entrega si se paga todo.
create function pg_temp.pedido(p_k text, p_fecha timestamptz, p_quien text, p_alumno text, p_tutor text, p_parentesco text,
                               p_tel text, p_escuela text, p_grado text, p_lineas text, p_anticipo text, p_metodo text,
                               p_se_lleva boolean)
returns void
language plpgsql as $$
declare
  v_esc uuid; v_ped uuid; v_folio text; v_cliente uuid; v_total numeric; v_anticipo numeric; v_recibo text;
  v_piezas integer := 0; v_idx integer := 0; r record; v_item uuid; v_exist integer; v_libre integer;
  v_precio numeric; v_nombre text;
begin
  select id into v_esc from escuelas where empresa_id = pg_temp.e() and clave = p_escuela;
  insert into clientes (empresa_id, nombre, parentesco, tel, creado_en)
  values (pg_temp.e(), p_tutor, p_parentesco, p_tel, p_fecha)
  on conflict (empresa_id, tel) where tel <> '' do update set nombre = excluded.nombre, parentesco = excluded.parentesco
  returning id into v_cliente;

  v_folio := pg_temp.folio('pedido');
  insert into pedidos (empresa_id, folio, alumno, tutor, parentesco, tel, escuela_id, grado, fecha, usuario_id, cliente_id, creado_en)
  values (pg_temp.e(), v_folio, p_alumno, p_tutor, p_parentesco, p_tel, v_esc, p_grado, p_fecha, pg_temp.uid(p_quien), v_cliente, p_fecha)
  returning id into v_ped;
  insert into demo_pedidos values (p_k, v_ped, v_folio);

  for r in
    select split_part(x, ':', 1) as prenda, split_part(x, ':', 2)::int as talla, split_part(x, ':', 3)::int as cant
      from unnest(string_to_array(replace(p_lineas, ' ', ''), ',')) with ordinality as l (x, n)
     order by n
  loop
    v_item := pg_temp.item(p_escuela, r.prenda);
    select existencia into v_exist from existencias where item_id = v_item and talla = r.talla;
    -- Lo libre descuenta lo apartado para otros pedidos (y para los renglones anteriores de este)
    v_libre := greatest(0, coalesce(v_exist, 0) - pg_temp.apartadas(v_item, r.talla));
    select ii.precio + pr.aumento_por_talla * (array_position(array[4, 6, 8, 10, 12, 14], r.talla) - 1), pr.nombre
      into v_precio, v_nombre
      from inventario_items ii join prendas pr on pr.id = ii.prenda_id where ii.id = v_item;
    insert into pedido_items (pedido_id, indice, item_id, prenda, talla, cantidad, precio_unitario, entregadas, en_taller)
    values (v_ped, v_idx, v_item, v_nombre, r.talla, r.cant, v_precio, 0, greatest(0, r.cant - v_libre));
    v_idx := v_idx + 1;
  end loop;

  v_total := pg_temp.total(v_ped);
  v_anticipo := pg_temp.monto(p_anticipo, v_total, v_total);
  if v_anticipo > v_total then raise exception 'El anticipo de % es mayor al total', v_folio; end if;
  if v_anticipo > 0 then
    v_recibo := pg_temp.folio('recibo');
    insert into abonos (empresa_id, pedido_id, folio, fecha, monto, metodo, usuario_id)
    values (pg_temp.e(), v_ped, v_recibo, p_fecha, v_anticipo, p_metodo, pg_temp.uid(p_quien));
  end if;
  if pg_temp.saldo(v_ped) <= 0 and p_se_lleva then
    v_piezas := pg_temp.entregar(v_ped, p_fecha, p_quien, 'Pagado al contado');
  end if;

  perform pg_temp.log(p_fecha, p_quien, 'ventas', 'POST /pedidos', v_folio,
    format('Levantó el pedido %s de %s por %s', v_folio, p_alumno, pg_temp.dinero(v_total))
    || case when v_anticipo > 0 then format(' con anticipo de %s (%s, recibo %s)', pg_temp.dinero(v_anticipo), p_metodo, v_recibo) else '' end
    || case when v_piezas > 0 then ' y se llevó ' || pg_temp.piezas(v_piezas) else '' end);
end;
$$;

-- Abono (PedidosService.registrarAbono)
create function pg_temp.abono(p_k text, p_fecha timestamptz, p_quien text, p_monto text, p_metodo text, p_se_lleva boolean)
returns void
language plpgsql as $$
declare v_ped uuid; v_pfolio text; v_saldo numeric; v_monto numeric; v_folio text; v_piezas integer := 0; v_liq boolean;
begin
  select id, folio into v_ped, v_pfolio from demo_pedidos where k = p_k;
  if exists (select 1 from pedidos where id = v_ped and cancelado_en is not null) then
    raise exception 'El pedido % está cancelado', v_pfolio;
  end if;
  v_saldo := pg_temp.saldo(v_ped);
  v_monto := pg_temp.monto(p_monto, pg_temp.total(v_ped), v_saldo);
  if v_monto <= 0 or v_monto > v_saldo then
    raise exception 'Abono de % no válido para % (saldo %)', v_monto, v_pfolio, v_saldo;
  end if;
  v_folio := pg_temp.folio('recibo');
  insert into abonos (empresa_id, pedido_id, folio, fecha, monto, metodo, usuario_id)
  values (pg_temp.e(), v_ped, v_folio, p_fecha, v_monto, p_metodo, pg_temp.uid(p_quien));
  v_liq := pg_temp.saldo(v_ped) <= 0;
  if v_liq and p_se_lleva then v_piezas := pg_temp.entregar(v_ped, p_fecha, p_quien, 'Al liquidar'); end if;
  perform pg_temp.log(p_fecha, p_quien, 'ventas', 'POST /pedidos/:folio/abonos', v_pfolio || ' · ' || v_folio,
    format('Cobró el abono %s de %s (%s) del pedido %s', v_folio, pg_temp.dinero(v_monto), p_metodo, v_pfolio)
    || case when v_liq then ' y quedó liquidado' else '' end
    || case when v_piezas > 0 then '; se llevó ' || pg_temp.piezas(v_piezas) else '' end);
end;
$$;

-- Entrega de lo que está listo (PedidosService.registrarEntrega)
create function pg_temp.entrega(p_k text, p_fecha timestamptz, p_quien text, p_nota text) returns void
language plpgsql as $$
declare v_ped uuid; v_pfolio text; v_n integer;
begin
  select id, folio into v_ped, v_pfolio from demo_pedidos where k = p_k;
  v_n := pg_temp.entregar(v_ped, p_fecha, p_quien, coalesce(p_nota, 'Entrega parcial'));
  if v_n = 0 then raise exception 'El pedido % no tiene piezas listas para entregar', v_pfolio; end if;
  perform pg_temp.log(p_fecha, p_quien, 'ventas', 'POST /pedidos/:folio/entregas',
    v_pfolio || ' · ' || (select folio from entregas where pedido_id = v_ped order by fecha desc, folio desc limit 1),
    format('Entregó %s del pedido %s', pg_temp.piezas(v_n), v_pfolio));
end;
$$;

-- Llegaron del taller las piezas que se mandaron hacer (PedidosService.recibirDelTaller)
create function pg_temp.taller(p_k text, p_fecha timestamptz, p_quien text) returns void
language plpgsql as $$
declare v_ped uuid; v_pfolio text; v_alumno text; r record; v_n integer := 0;
begin
  select dp.id, dp.folio, p.alumno into v_ped, v_pfolio, v_alumno
    from demo_pedidos dp join pedidos p on p.id = dp.id where dp.k = p_k;
  for r in
    select id, item_id, talla, least(en_taller, cantidad - entregadas) as n
      from pedido_items where pedido_id = v_ped and least(en_taller, cantidad - entregadas) > 0 order by indice
  loop
    update pedido_items set en_taller = 0 where id = r.id;
    perform pg_temp.mover(r.item_id, r.talla, 'entrada', r.n, 'Llegó del taller · ' || v_alumno, p_fecha, v_pfolio, p_quien);
    v_n := v_n + r.n;
  end loop;
  if v_n = 0 then raise exception 'El pedido % no tiene piezas en taller', v_pfolio; end if;
  perform pg_temp.log(p_fecha, p_quien, 'ventas', 'POST /pedidos/:folio/taller', v_pfolio,
    format('Recibió del taller %s para el pedido %s', pg_temp.piezas(v_n), v_pfolio));
end;
$$;

-- Anula el último abono vigente (capturado por error)
create function pg_temp.anular(p_k text, p_fecha timestamptz, p_quien text, p_motivo text) returns void
language plpgsql as $$
declare v_ped uuid; v_pfolio text; a record;
begin
  select id, folio into v_ped, v_pfolio from demo_pedidos where k = p_k;
  select * into a from abonos where pedido_id = v_ped and anulado_en is null order by fecha desc, folio desc limit 1;
  update abonos set anulado_en = p_fecha, anulado_por = pg_temp.uid(p_quien), motivo_anulacion = p_motivo where id = a.id;
  if pg_temp.valor_entregado(v_ped) > pg_temp.abonado(v_ped) then
    raise exception 'Al anular % el pedido % queda con más entregado que abonado', a.folio, v_pfolio;
  end if;
  perform pg_temp.log(p_fecha, p_quien, 'ventas', 'POST /pedidos/:folio/abonos/:recibo/anular', v_pfolio || ' · ' || a.folio,
    format('Anuló el recibo %s de %s (%s) del pedido %s: “%s”', a.folio, pg_temp.dinero(a.monto), a.metodo, v_pfolio, p_motivo));
end;
$$;

-- Cancela el pedido: anula sus abonos (se devuelve el dinero) y libera lo apartado
create function pg_temp.cancelar(p_k text, p_fecha timestamptz, p_quien text, p_motivo text) returns void
language plpgsql as $$
declare v_ped uuid; v_pfolio text;
begin
  select id, folio into v_ped, v_pfolio from demo_pedidos where k = p_k;
  if exists (select 1 from pedido_items where pedido_id = v_ped and entregadas > 0) then
    raise exception 'El pedido % ya tiene entregas', v_pfolio;
  end if;
  update abonos set anulado_en = p_fecha, anulado_por = pg_temp.uid(p_quien), motivo_anulacion = 'Pedido cancelado: ' || p_motivo
   where pedido_id = v_ped and anulado_en is null;
  update pedidos set cancelado_en = p_fecha, cancelado_por = pg_temp.uid(p_quien), motivo_cancelacion = p_motivo where id = v_ped;
  perform pg_temp.log(p_fecha, p_quien, 'ventas', 'POST /pedidos/:folio/cancelar', v_pfolio,
    format('Canceló el pedido %s: “%s”', v_pfolio, p_motivo));
end;
$$;

-- Ajuste de inventario (conteo físico, merma)
create function pg_temp.ajuste(p_fecha timestamptz, p_quien text, p_escuela text, p_prenda text, p_talla integer,
                               p_cant integer, p_motivo text)
returns void
language plpgsql as $$
declare v_item uuid; v_clave text; v_nombre text;
begin
  v_item := pg_temp.item(p_escuela, p_prenda);
  perform pg_temp.mover(v_item, p_talla, 'ajuste', p_cant, p_motivo, p_fecha, null, p_quien);
  if (select existencia from existencias where item_id = v_item and talla = p_talla) < pg_temp.apartadas(v_item, p_talla) then
    raise exception 'El ajuste deja menos piezas que las apartadas (% %, T%)', p_escuela, p_prenda, p_talla;
  end if;
  select ii.clave, pr.nombre into v_clave, v_nombre from inventario_items ii join prendas pr on pr.id = ii.prenda_id where ii.id = v_item;
  perform pg_temp.log(p_fecha, p_quien, 'inventario', 'POST /inventario/:clave/ajustes', v_clave,
    format('Ajustó el inventario de %s (%s piezas): “%s”', v_nombre, case when p_cant > 0 then '+' || p_cant else p_cant::text end, p_motivo));
end;
$$;

-- Recalcula pagado y fecha de pago según los pagos vigentes
create function pg_temp.recalcular_cuenta(p_cuenta uuid) returns void
language sql as $$
  update cuentas_por_pagar c
     set pagado = x.pagado, fecha_pago = case when x.pagado then x.ultima end
    from (select coalesce(sum(monto), 0) >= (select monto from cuentas_por_pagar where id = p_cuenta) and count(*) > 0 as pagado,
                 max(fecha) as ultima
            from pagos_proveedor where cuenta_id = p_cuenta and anulado_en is null) x
   where c.id = p_cuenta
$$;

create function pg_temp.pagar(p_cuenta uuid, p_fecha timestamptz, p_quien text, p_monto text, p_metodo text,
                              p_ref text, p_de_caja boolean)
returns numeric
language plpgsql as $$
declare v_total numeric; v_saldo numeric; v_monto numeric;
begin
  select monto into v_total from cuentas_por_pagar where id = p_cuenta;
  v_saldo := v_total - (select coalesce(sum(monto), 0) from pagos_proveedor where cuenta_id = p_cuenta and anulado_en is null);
  v_monto := pg_temp.monto(p_monto, v_total, v_saldo);
  if v_monto <= 0 or v_monto > v_saldo then raise exception 'Pago de % no válido (saldo %)', v_monto, v_saldo; end if;
  insert into pagos_proveedor (empresa_id, cuenta_id, monto, fecha, metodo, referencia, de_caja, usuario_id, creado_en)
  values (pg_temp.e(), p_cuenta, v_monto, p_fecha, p_metodo, p_ref, p_de_caja, pg_temp.uid(p_quien), p_fecha);
  perform pg_temp.recalcular_cuenta(p_cuenta);
  return v_monto;
end;
$$;

-- Pago a proveedor (ProveedoresService.registrarPago)
create function pg_temp.pago(p_k text, p_fecha timestamptz, p_quien text, p_monto text, p_metodo text, p_ref text, p_de_caja boolean)
returns void
language plpgsql as $$
declare c record; v_monto numeric;
begin
  select dc.id, dc.folio, pv.nombre as proveedor into c
    from demo_cuentas dc join cuentas_por_pagar cp on cp.id = dc.id join proveedores pv on pv.id = cp.proveedor_id
   where dc.k = p_k;
  v_monto := pg_temp.pagar(c.id, p_fecha, p_quien, p_monto, p_metodo, p_ref, p_de_caja);
  perform pg_temp.log(p_fecha, p_quien, 'proveedores', 'POST /cuentas/:folio/pagos', c.folio,
    format('Registró un pago de %s (%s%s) a la cuenta %s de %s', pg_temp.dinero(v_monto), p_metodo,
           case when p_de_caja then ', con dinero de la caja' else '' end, c.folio, c.proveedor)
    || case when (select pagado from cuentas_por_pagar where id = c.id) then '; quedó pagada' else '' end);
end;
$$;

-- Cuenta por pagar de insumos capturada a mano
create function pg_temp.cuenta(p_k text, p_fecha timestamptz, p_quien text, p_proveedor text, p_tipo text, p_concepto text,
                               p_factura text, p_monto numeric, p_dias integer, p_notas text)
returns void
language plpgsql as $$
declare v_id uuid; v_folio text;
begin
  v_folio := pg_temp.folio('cuenta');
  insert into cuentas_por_pagar (empresa_id, folio, proveedor_id, tipo, concepto, factura, monto, fecha_compra, vence, notas, usuario_id, creado_en)
  values (pg_temp.e(), v_folio, (select id from proveedores where empresa_id = pg_temp.e() and nombre = p_proveedor),
          p_tipo, p_concepto, p_factura, p_monto, p_fecha, pg_temp.dia_mas(p_fecha, p_dias), p_notas, pg_temp.uid(p_quien), p_fecha)
  returning id into v_id;
  insert into demo_cuentas values (p_k, v_id, v_folio);
  perform pg_temp.log(p_fecha, p_quien, 'proveedores', 'POST /cuentas', v_folio,
    format('Capturó la cuenta %s de %s por %s', v_folio, p_proveedor, pg_temp.dinero(p_monto)));
end;
$$;

create temp table demo_renglones (orden integer, item_id uuid, talla integer, cantidad integer, costo numeric) on commit drop;

-- Compra de mercancía (ComprasService.registrar): entra al inventario, actualiza el costo,
-- genera su cuenta por pagar y, si es de contado, la paga en efectivo.
-- Renglones: 'escuela-prenda:talla:cantidad:costo'
create function pg_temp.compra(p_k text, p_fecha timestamptz, p_quien text, p_proveedor text, p_factura text, p_pago text,
                               p_dias integer, p_lineas text, p_notas text)
returns void
language plpgsql as $$
declare
  v_prov uuid; v_folio text; v_cuenta uuid; v_cfolio text; v_compra uuid; v_total numeric := 0; v_piezas integer := 0;
  v_prendas text; r record; v_item uuid; v_orden integer := 0;
begin
  select id into v_prov from proveedores where empresa_id = pg_temp.e() and nombre = p_proveedor;
  v_folio := pg_temp.folio('compra');
  delete from demo_renglones;
  for r in
    select split_part(split_part(x, ':', 1), '-', 1) as escuela,
           substr(split_part(x, ':', 1), position('-' in split_part(x, ':', 1)) + 1) as prenda,
           split_part(x, ':', 2)::int as talla, split_part(x, ':', 3)::int as cant, split_part(x, ':', 4)::numeric as costo
      from unnest(string_to_array(replace(p_lineas, ' ', ''), ',')) with ordinality as l (x, n)
     order by n
  loop
    v_item := pg_temp.item(r.escuela, r.prenda);
    perform pg_temp.mover(v_item, r.talla, 'entrada', r.cant, format('Compra %s · %s', v_folio, p_proveedor), p_fecha, p_factura, p_quien);
    update inventario_items set costo = r.costo where id = v_item;
    insert into demo_renglones values (v_orden, v_item, r.talla, r.cant, r.costo);
    v_orden := v_orden + 1;
    v_total := v_total + r.cant * r.costo;
    v_piezas := v_piezas + r.cant;
  end loop;

  select string_agg(x.nombre, ', ' order by x.primero) into v_prendas
    from (select pr.nombre, min(dr.orden) as primero
            from demo_renglones dr join inventario_items ii on ii.id = dr.item_id join prendas pr on pr.id = ii.prenda_id
           group by pr.nombre) x;

  v_cfolio := pg_temp.folio('cuenta');
  insert into cuentas_por_pagar (empresa_id, folio, proveedor_id, tipo, concepto, factura, monto, fecha_compra, vence, notas, usuario_id, creado_en)
  values (pg_temp.e(), v_cfolio, v_prov, 'Prendas', format('Compra %s: %s piezas · %s', v_folio, v_piezas, v_prendas),
          p_factura, v_total, p_fecha, case when p_pago = 'credito' then pg_temp.dia_mas(p_fecha, p_dias) else p_fecha end,
          p_notas, pg_temp.uid(p_quien), p_fecha)
  returning id into v_cuenta;
  insert into demo_cuentas values (p_k, v_cuenta, v_cfolio);
  if p_pago = 'contado' then
    perform pg_temp.pagar(v_cuenta, p_fecha, p_quien, 'resto', 'Efectivo', 'Compra de contado ' || v_folio, false);
  end if;

  insert into compras (empresa_id, folio, fecha, proveedor_id, factura, total, pago, cuenta_id, notas, usuario_id, creado_en)
  values (pg_temp.e(), v_folio, p_fecha, v_prov, p_factura, v_total, p_pago, v_cuenta, p_notas, pg_temp.uid(p_quien), p_fecha)
  returning id into v_compra;
  insert into compra_renglones (compra_id, orden, item_id, talla, cantidad, costo_unitario)
  select v_compra, orden, item_id, talla, cantidad, costo from demo_renglones order by orden;

  perform pg_temp.log(p_fecha, p_quien, 'compras', 'POST /compras', v_folio,
    format('Registró la compra %s a %s: %s, %s', v_folio, p_proveedor, pg_temp.piezas(v_piezas),
           case when p_pago = 'contado' then 'de contado' else 'a crédito' end));
end;
$$;

-- Corte de caja (CajaService.cerrar): misma foto del periodo que datosPeriodo + resumirPeriodo
-- y mismo cuadre que cuadrarCaja. Cada corte empieza donde terminó el anterior.
create function pg_temp.corte(p_hasta timestamptz, p_quien text, p_turno text, p_dif numeric, p_salidas jsonb, p_obs text)
returns void
language plpgsql as $$
declare
  v_desde timestamptz; v_fondo numeric; v_ult record; v_folio text;
  v_cobros jsonb; c_n integer; c_ef numeric; c_tr numeric; c_ta numeric;
  v_ventas jsonb; v_n integer; v_imp numeric; v_pz integer;
  v_inv jsonb; v_compras jsonb; v_entregas jsonb; v_anul jsonb; v_canc jsonb; v_pagos jsonb; v_reint jsonb; v_porv jsonb;
  d_n integer; d_ef numeric; d_tr numeric; d_ta numeric; pp_n integer; v_pp numeric; re_n integer; v_re numeric;
  v_salidas numeric; v_esp_ef numeric; v_decl numeric; v_fsig numeric; v_notas text;
begin
  select hasta, fondo_siguiente into v_ult from cortes_caja where empresa_id = pg_temp.e() order by hasta desc limit 1;
  if found then
    v_desde := v_ult.hasta; v_fondo := v_ult.fondo_siguiente;
  else
    v_desde := ((p_hasta at time zone pg_temp.tz())::date)::timestamp at time zone pg_temp.tz();
    v_fondo := 1500;
  end if;

  -- Cobros (un abono anulado dentro del periodo no cuenta)
  select coalesce(jsonb_agg(jsonb_build_object('folio', a.folio, 'pedido', pe.folio, 'alumno', pe.alumno, 'escuela', es.corto,
                  'metodo', a.metodo, 'monto', a.monto, 'fecha', pg_temp.js(a.fecha), 'usuario', u.nombre) order by a.fecha, a.folio), '[]'),
         count(*),
         coalesce(sum(a.monto) filter (where a.metodo = 'Efectivo'), 0),
         coalesce(sum(a.monto) filter (where a.metodo = 'Transferencia'), 0),
         coalesce(sum(a.monto) filter (where a.metodo = 'Tarjeta'), 0)
    into v_cobros, c_n, c_ef, c_tr, c_ta
    from abonos a
    join pedidos pe on pe.id = a.pedido_id
    join escuelas es on es.id = pe.escuela_id
    left join usuarios u on u.id = a.usuario_id
   where a.empresa_id = pg_temp.e() and a.fecha >= v_desde and a.fecha < p_hasta
     and (a.anulado_en is null or a.anulado_en >= p_hasta);

  -- Pedidos nuevos
  select coalesce(jsonb_agg(jsonb_build_object('folio', v.folio, 'alumno', v.alumno, 'escuela', v.escuela, 'total', v.total,
                  'piezas', v.piezas, 'fecha', pg_temp.js(v.fecha), 'usuario', v.usuario) order by v.fecha), '[]'),
         count(*), coalesce(sum(v.total), 0), coalesce(sum(v.piezas), 0)
    into v_ventas, v_n, v_imp, v_pz
    from (select pe.folio, pe.alumno, pe.fecha, es.corto as escuela, u.nombre as usuario,
                 coalesce(sum(i.cantidad * i.precio_unitario), 0) as total, coalesce(sum(i.cantidad), 0)::int as piezas
            from pedidos pe
            join escuelas es on es.id = pe.escuela_id
            left join usuarios u on u.id = pe.usuario_id
            left join pedido_items i on i.pedido_id = pe.id
           where pe.empresa_id = pg_temp.e() and pe.fecha >= v_desde and pe.fecha < p_hasta
             and (pe.cancelado_en is null or pe.cancelado_en >= p_hasta)
           group by pe.id, es.corto, u.nombre) v;

  -- Movimientos de inventario (categoriaDe)
  select jsonb_build_object(
           'compra',      coalesce(sum(m.cantidad) filter (where m.cat = 'compra'), 0),
           'taller',      coalesce(sum(m.cantidad) filter (where m.cat = 'taller'), 0),
           'otraEntrada', coalesce(sum(m.cantidad) filter (where m.cat = 'otra-entrada'), 0),
           'entrega',     coalesce(sum(m.cantidad) filter (where m.cat = 'entrega'), 0),
           'devolucion',  coalesce(sum(m.cantidad) filter (where m.cat = 'devolucion'), 0),
           'ajusteMas',   coalesce(sum(m.cantidad) filter (where m.cat = 'ajuste' and m.cantidad > 0), 0),
           'ajusteMenos', coalesce(sum(m.cantidad) filter (where m.cat = 'ajuste' and m.cantidad < 0), 0),
           'lista', coalesce(jsonb_agg(jsonb_build_object('fecha', pg_temp.js(m.fecha), 'categoria', m.cat, 'escuela', m.escuela,
                      'prenda', m.prenda, 'talla', m.talla, 'cantidad', m.cantidad, 'existencia', m.existencia, 'motivo', m.motivo,
                      'referencia', m.referencia, 'usuario', m.usuario) order by m.fecha, m.secuencia), '[]'))
    into v_inv
    from (select mv.*, pr.nombre as prenda, es.corto as escuela, u.nombre as usuario,
                 case when mv.tipo = 'salida' then 'entrega'
                      when mv.tipo = 'devolucion' then 'devolucion'
                      when mv.tipo = 'ajuste' then 'ajuste'
                      when mv.motivo ~ '^Compra ' then 'compra'
                      when mv.motivo ~ '^Lleg[oó] del taller' then 'taller'
                      else 'otra-entrada' end as cat
            from movimientos_inventario mv
            join inventario_items ii on ii.id = mv.item_id
            join prendas pr on pr.id = ii.prenda_id
            join escuelas es on es.id = ii.escuela_id
            left join usuarios u on u.id = mv.usuario_id
           where mv.empresa_id = pg_temp.e() and mv.fecha >= v_desde and mv.fecha < p_hasta) m;

  -- Compras registradas o canceladas en el turno
  select coalesce(jsonb_agg(jsonb_build_object('folio', c.folio, 'proveedor', pv.nombre, 'factura', c.factura, 'total', c.total,
                  'pago', c.pago, 'usuario', u.nombre,
                  'registrada', (c.creado_en >= v_desde and c.creado_en < p_hasta), 'cancelada', c.cancelada is not null,
                  'piezas', (select coalesce(sum(r.cantidad), 0) from compra_renglones r where r.compra_id = c.id)) order by c.creado_en), '[]'),
         string_agg(format('Se recibió la compra %s de %s (%s).', c.folio, pv.nombre,
                           pg_temp.piezas((select coalesce(sum(r.cantidad), 0)::int from compra_renglones r where r.compra_id = c.id))),
                    ' ' order by c.creado_en)
    into v_compras, v_notas
    from compras c join proveedores pv on pv.id = c.proveedor_id left join usuarios u on u.id = c.usuario_id
   where c.empresa_id = pg_temp.e()
     and ((c.creado_en >= v_desde and c.creado_en < p_hasta) or (c.cancelada >= v_desde and c.cancelada < p_hasta));

  select coalesce(jsonb_agg(jsonb_build_object('folio', e.folio, 'fecha', pg_temp.js(e.fecha), 'pedido', pe.folio, 'alumno', pe.alumno,
                  'usuario', u.nombre,
                  'piezas', (select coalesce(sum(ei.cantidad), 0) from entrega_items ei where ei.entrega_id = e.id)) order by e.fecha), '[]')
    into v_entregas
    from entregas e join pedidos pe on pe.id = e.pedido_id left join usuarios u on u.id = e.usuario_id
   where e.empresa_id = pg_temp.e() and e.fecha >= v_desde and e.fecha < p_hasta;

  -- Abonos anulados en el turno (devolucion = se cobró en un turno ya cerrado)
  select coalesce(jsonb_agg(jsonb_build_object('folio', a.folio, 'pedido', pe.folio, 'alumno', pe.alumno, 'metodo', a.metodo,
                  'monto', a.monto, 'fecha', pg_temp.js(a.fecha), 'anuladoEn', pg_temp.js(a.anulado_en),
                  'motivo', coalesce(a.motivo_anulacion, ''), 'usuario', u.nombre, 'devolucion', a.fecha < v_desde)
                  order by a.anulado_en, a.folio), '[]'),
         count(*) filter (where a.fecha < v_desde),
         coalesce(sum(a.monto) filter (where a.fecha < v_desde and a.metodo = 'Efectivo'), 0),
         coalesce(sum(a.monto) filter (where a.fecha < v_desde and a.metodo = 'Transferencia'), 0),
         coalesce(sum(a.monto) filter (where a.fecha < v_desde and a.metodo = 'Tarjeta'), 0)
    into v_anul, d_n, d_ef, d_tr, d_ta
    from abonos a join pedidos pe on pe.id = a.pedido_id left join usuarios u on u.id = a.anulado_por
   where a.empresa_id = pg_temp.e() and a.anulado_en >= v_desde and a.anulado_en < p_hasta;

  select coalesce(jsonb_agg(jsonb_build_object('folio', pe.folio, 'alumno', pe.alumno, 'motivo', coalesce(pe.motivo_cancelacion, ''),
                  'fecha', pg_temp.js(pe.cancelado_en), 'usuario', u.nombre, 'total', pg_temp.total(pe.id)) order by pe.cancelado_en), '[]')
    into v_canc
    from pedidos pe left join usuarios u on u.id = pe.cancelado_por
   where pe.empresa_id = pg_temp.e() and pe.cancelado_en >= v_desde and pe.cancelado_en < p_hasta;

  -- Pagos a proveedores con efectivo de la caja, y reintegros de pagos anulados
  select coalesce(jsonb_agg(jsonb_build_object('cuenta', c.folio, 'proveedor', pv.nombre, 'concepto', c.concepto, 'monto', pp.monto,
                  'fecha', pg_temp.js(pp.creado_en), 'referencia', pp.referencia, 'usuario', u.nombre) order by pp.creado_en), '[]'),
         count(*), coalesce(sum(pp.monto), 0)
    into v_pagos, pp_n, v_pp
    from pagos_proveedor pp join cuentas_por_pagar c on c.id = pp.cuenta_id join proveedores pv on pv.id = c.proveedor_id
    left join usuarios u on u.id = pp.usuario_id
   where pp.empresa_id = pg_temp.e() and pp.de_caja and pp.creado_en >= v_desde and pp.creado_en < p_hasta
     and (pp.anulado_en is null or pp.anulado_en >= p_hasta);

  select coalesce(jsonb_agg(jsonb_build_object('cuenta', c.folio, 'proveedor', pv.nombre, 'concepto', c.concepto, 'monto', pp.monto,
                  'fecha', pg_temp.js(pp.creado_en), 'referencia', pp.referencia, 'usuario', u.nombre,
                  'anuladoEn', pg_temp.js(pp.anulado_en), 'motivo', coalesce(pp.motivo_anulacion, '')) order by pp.anulado_en), '[]'),
         count(*), coalesce(sum(pp.monto), 0)
    into v_reint, re_n, v_re
    from pagos_proveedor pp join cuentas_por_pagar c on c.id = pp.cuenta_id join proveedores pv on pv.id = c.proveedor_id
    left join usuarios u on u.id = pp.anulado_por
   where pp.empresa_id = pg_temp.e() and pp.de_caja and pp.creado_en < v_desde and pp.anulado_en >= v_desde and pp.anulado_en < p_hasta;

  -- Por vendedor: lo que cobró cada quien y los pedidos que levantó
  select coalesce(jsonb_agg(jsonb_build_object('nombre', x.nombre, 'efectivo', x.ef, 'transferencia', x.tr, 'tarjeta', x.ta,
                  'pedidos', x.ped, 'ventas', x.ven) order by (x.ef + x.tr + x.ta) desc, x.ven desc), '[]')
    into v_porv
    from (select nombre, sum(ef) as ef, sum(tr) as tr, sum(ta) as ta, sum(ped)::int as ped, sum(ven) as ven
            from (select coalesce(c->>'usuario', 'Sin vendedor asignado') as nombre,
                         case when c->>'metodo' = 'Efectivo' then (c->>'monto')::numeric else 0 end as ef,
                         case when c->>'metodo' = 'Transferencia' then (c->>'monto')::numeric else 0 end as tr,
                         case when c->>'metodo' = 'Tarjeta' then (c->>'monto')::numeric else 0 end as ta,
                         0 as ped, 0::numeric as ven
                    from jsonb_array_elements(v_cobros) c
                  union all
                  select coalesce(v->>'usuario', 'Sin vendedor asignado'), 0, 0, 0, 1, (v->>'total')::numeric
                    from jsonb_array_elements(v_ventas) v) t
           group by nombre) x;

  -- Cuadre (cuadrarCaja)
  select coalesce(sum((s->>'monto')::numeric), 0) into v_salidas from jsonb_array_elements(p_salidas) s;
  v_esp_ef := v_fondo + c_ef - d_ef - v_salidas - v_pp + v_re;
  v_decl := v_esp_ef + p_dif;
  if v_decl < 0 then raise exception 'El corte de % queda con efectivo negativo', p_hasta; end if;
  v_fsig := least(1500, v_decl);

  v_folio := pg_temp.folio('corte');
  insert into cortes_caja (
    empresa_id, folio, turno, desde, hasta, usuario_id, usuario_nombre, fondo_inicial,
    esperado_efectivo, esperado_transferencia, esperado_tarjeta,
    declarado_efectivo, declarado_transferencia, declarado_tarjeta,
    salidas, total_salidas, fondo_siguiente, retiro, diferencia_efectivo,
    notas_inventario, observaciones, resumen, creado_en)
  values (
    pg_temp.e(), v_folio, p_turno, v_desde, p_hasta, pg_temp.uid(p_quien), pg_temp.unom(p_quien), v_fondo,
    v_esp_ef, c_tr - d_tr, c_ta - d_ta,
    v_decl, c_tr - d_tr, c_ta - d_ta,
    p_salidas, v_salidas, v_fsig, greatest(0, v_decl - v_fsig), p_dif,
    coalesce(v_notas, ''), coalesce(p_obs, ''),
    jsonb_build_object(
      'cobros', jsonb_build_object('cantidad', c_n, 'total', c_ef + c_tr + c_ta, 'efectivo', c_ef, 'transferencia', c_tr,
                                   'tarjeta', c_ta, 'lista', v_cobros),
      'ventas', jsonb_build_object('pedidos', v_n, 'importe', v_imp, 'piezas', v_pz, 'lista', v_ventas),
      'porVendedor', v_porv,
      'inventario', v_inv,
      'compras', v_compras,
      'entregas', v_entregas,
      'devoluciones', jsonb_build_object('cantidad', d_n, 'total', d_ef + d_tr + d_ta, 'efectivo', d_ef, 'transferencia', d_tr, 'tarjeta', d_ta),
      'anulaciones', v_anul,
      'cancelaciones', v_canc,
      'pagosProveedor', jsonb_build_object('cantidad', pp_n, 'total', v_pp, 'lista', v_pagos),
      'reintegros', jsonb_build_object('cantidad', re_n, 'total', v_re, 'lista', v_reint)),
    p_hasta);

  perform pg_temp.log(p_hasta, p_quien, 'caja', 'POST /caja/cortes', v_folio,
    'Cerró la caja con el corte ' || v_folio
    || case when p_dif = 0 then '; el efectivo cuadró'
            when p_dif > 0 then '; sobraron ' || pg_temp.dinero(p_dif) || ' de efectivo'
            else '; faltaron ' || pg_temp.dinero(-p_dif) || ' de efectivo' end);
end;
$$;

-- =====================================================================
-- CATÁLOGO
-- =====================================================================
insert into escuelas (empresa_id, clave, nombre, corto, chip, punto, orden, creado_en) values
  (pg_temp.e(), 'va', 'Colegio Valle Alto',          'Valle Alto',   'bg-sky-100 text-sky-800',         'bg-sky-500',     1, pg_temp.f(-95, '10:00')),
  (pg_temp.e(), 'ar', 'Instituto Arboleda',          'Arboleda',     'bg-violet-100 text-violet-800',   'bg-violet-500',  2, pg_temp.f(-95, '10:02')),
  (pg_temp.e(), 'nh', 'Primaria Nuevo Horizonte',    'N. Horizonte', 'bg-emerald-100 text-emerald-800', 'bg-emerald-500', 3, pg_temp.f(-95, '10:04')),
  (pg_temp.e(), 'mv', 'Colegio Monteverde',          'Monteverde',   'bg-indigo-100 text-indigo-800',   'bg-indigo-500',  4, pg_temp.f(-95, '10:06'));

insert into prendas (empresa_id, clave, nombre, aumento_por_talla, creado_en) values
  (pg_temp.e(), 'polo',        'Playera polo con escudo', 10, pg_temp.f(-95, '10:10')),
  (pg_temp.e(), 'sueter',      'Suéter escolar',          20, pg_temp.f(-95, '10:11')),
  (pg_temp.e(), 'falda',       'Falda tableada',          15, pg_temp.f(-95, '10:12')),
  (pg_temp.e(), 'pantalon',    'Pantalón escolar',        15, pg_temp.f(-95, '10:13')),
  (pg_temp.e(), 'pants',       'Pants deportivo',         15, pg_temp.f(-95, '10:14')),
  (pg_temp.e(), 'playera-dep', 'Playera deportiva',       10, pg_temp.f(-95, '10:15')),
  (pg_temp.e(), 'chamarra',    'Chamarra de invierno',    25, pg_temp.f(-95, '10:16'));

-- Artículos: precio de la talla 4 (las demás suman el aumento por talla), costo y existencia inicial (T4…T14)
create temp table demo_inventario (clave text, escuela text, prenda text, precio numeric, costo numeric, t integer[]) on commit drop;
insert into demo_inventario values
  ('I01', 'va', 'polo',        230, 125, '{10,10,12,10,8,7}'),
  ('I02', 'va', 'sueter',      420, 235, '{5,6,6,6,5,3}'),
  ('I03', 'va', 'falda',       350, 190, '{5,6,6,5,4,3}'),
  ('I04', 'va', 'pantalon',    340, 185, '{4,6,6,6,5,3}'),
  ('I05', 'va', 'pants',       390, 215, '{6,6,6,6,4,4}'),
  ('I06', 'ar', 'polo',        240, 130, '{8,10,10,10,8,5}'),
  ('I07', 'ar', 'sueter',      450, 250, '{5,6,6,6,5,3}'),
  ('I08', 'ar', 'pantalon',    360, 195, '{4,6,8,8,5,3}'),
  ('I09', 'ar', 'chamarra',    520, 295, '{3,4,4,4,3,2}'),
  ('I10', 'nh', 'polo',        210, 115, '{8,10,13,10,8,5}'),
  ('I11', 'nh', 'falda',       320, 175, '{5,6,6,5,4,3}'),
  ('I12', 'nh', 'pants',       370, 205, '{5,6,6,6,4,3}'),
  ('I13', 'nh', 'playera-dep', 180,  95, '{6,8,8,8,6,4}'),
  ('I14', 'mv', 'polo',        220, 120, '{8,10,10,12,8,5}'),
  ('I15', 'mv', 'sueter',      410, 230, '{5,6,6,6,5,3}'),
  ('I16', 'mv', 'falda',       330, 180, '{5,6,6,5,4,4}'),
  ('I17', 'mv', 'chamarra',    500, 285, '{4,4,4,4,4,2}');

insert into inventario_items (empresa_id, clave, escuela_id, prenda_id, precio, costo, creado_en)
select pg_temp.e(), d.clave, es.id, pr.id, d.precio, d.costo, pg_temp.f(-95, '11:00')
  from demo_inventario d
  join escuelas es on es.empresa_id = pg_temp.e() and es.clave = d.escuela
  join prendas pr on pr.empresa_id = pg_temp.e() and pr.clave = d.prenda
 order by d.clave;

insert into existencias (item_id, talla, existencia)
select ii.id, t, 0 from inventario_items ii cross join unnest(array[4, 6, 8, 10, 12, 14]) t where ii.empresa_id = pg_temp.e();

-- Bitácora del alta del catálogo y del equipo
do $$
declare r record;
begin
  for r in select nombre, creado_en from escuelas where empresa_id = pg_temp.e() order by orden loop
    perform pg_temp.log(r.creado_en, 'laura', 'catalogo', 'POST /escuelas', '', 'Dio de alta la escuela ' || r.nombre);
  end loop;
  for r in select nombre, creado_en from prendas where empresa_id = pg_temp.e() order by creado_en loop
    perform pg_temp.log(r.creado_en, 'laura', 'catalogo', 'POST /prendas', '', 'Dio de alta la prenda ' || r.nombre);
  end loop;
  for r in select d.clave, d.escuela, d.precio, pr.nombre from demo_inventario d
             join prendas pr on pr.empresa_id = pg_temp.e() and pr.clave = d.prenda order by d.clave loop
    perform pg_temp.log(pg_temp.f(-95, '11:00'), 'laura', 'inventario', 'POST /inventario', r.clave,
      format('Dio de alta %s para %s a %s', r.nombre, r.escuela, pg_temp.dinero(r.precio)));
  end loop;
  for r in select u.nombre, u.creado_en from usuarios u join demo_u d on d.id = u.id where d.rol = 'vendedor' order by u.nombre loop
    perform pg_temp.log(r.creado_en, 'laura', 'tienda', 'POST /usuarios', '', format('Dio de alta al usuario %s (vendedor)', r.nombre));
  end loop;
  perform pg_temp.log(pg_temp.f(-95, '09:40'), 'laura', 'tienda', 'PATCH /empresa', '', 'Cambió los datos de la tienda');

  -- Inventario inicial (conteo físico al arrancar con el sistema)
  for r in select ii.id, t.talla, d.t[t.n] as n
             from demo_inventario d
             join inventario_items ii on ii.empresa_id = pg_temp.e() and ii.clave = d.clave
             cross join unnest(array[4, 6, 8, 10, 12, 14]) with ordinality as t (talla, n)
            where d.t[t.n] > 0
            order by d.clave, t.n loop
    perform pg_temp.mover(r.id, r.talla, 'entrada', r.n, 'Inventario inicial', pg_temp.f(-92, '09:00'), null, 'laura');
  end loop;
end;
$$;

-- =====================================================================
-- PROVEEDORES
-- =====================================================================
insert into proveedores (empresa_id, nombre, contacto, tel, ciudad, rfc, banco, clabe, credito, creado_en) values
  (pg_temp.e(), 'Confecciones Santa Rita',    'Ing. Ramón Gutiérrez', '4422308815', 'Querétaro, Qro.',   'CSR120604HM2', 'BBVA',      '012680001198765437', '30 días', pg_temp.f(-94, '12:00')),
  (pg_temp.e(), 'Tejidos y Punto del Bajío',  'Sra. Leticia Arce',    '4454572219', 'Moroleón, Gto.',    'TPB090311KD8', 'Banorte',   '072225008834561290', '30 días', pg_temp.f(-94, '12:05')),
  (pg_temp.e(), 'Textiles Galván',            'Lic. Mario Galván',    '3336158840', 'Guadalajara, Jal.', 'TGA980723PL5', 'Santander', '014320655098761234', '15 días', pg_temp.f(-94, '12:10')),
  (pg_temp.e(), 'Bordados Express Querétaro', 'Daniela Ortega',       '4421907734', 'Querétaro, Qro.',   'BEQ170910LM5', 'BanCoppel', '137680100234567899', '15 días', pg_temp.f(-94, '12:15')),
  (pg_temp.e(), 'Avíos La Aguja',             'Martha Salinas',       '4777158830', 'León, Gto.',        'ALA110505HG2', 'BBVA',      '012225009988776652', 'Contado', pg_temp.f(-94, '12:20')),
  (pg_temp.e(), 'Deportivos Cumbre',          'Héctor Ramírez',       '2224106677', 'Puebla, Pue.',      'DCU150622QW1', 'Banamex',   '002650701234567894', '30 días', pg_temp.f(-94, '12:25'));

do $$
declare r record;
begin
  for r in select nombre, creado_en from proveedores where empresa_id = pg_temp.e() order by creado_en loop
    perform pg_temp.log(r.creado_en, 'laura', 'proveedores', 'POST /proveedores', '', 'Dio de alta al proveedor ' || r.nombre);
  end loop;
end;
$$;

-- =====================================================================
-- OPERACIÓN: eventos en orden cronológico
-- quien = null → el vendedor del turno (antes de las 15:00 Carlos, después Daniela)
-- =====================================================================
create temp table demo_eventos (
  orden serial, dia integer not null, hora time not null, tipo text not null, k text, quien text, a jsonb not null default '{}'
) on commit drop;

-- Pedidos: renglones 'prenda:talla:cantidad'; anticipo '100%' (de contado), '50%' o '0'
insert into demo_eventos (dia, hora, tipo, k, quien, a)
select p.dia, p.hora::time, 'pedido', p.k, p.quien,
       jsonb_build_object('alumno', p.alumno, 'tutor', p.tutor, 'parentesco', p.parentesco, 'tel', p.tel, 'escuela', p.escuela,
                          'grado', p.grado, 'lineas', p.lineas, 'anticipo', p.anticipo, 'metodo', p.metodo, 'se_lleva', p.se_lleva)
from (values
  -- Finales de septiembre
  ('k01', -90, '10:20', null, 'Sofía Hernández Ríos',     'Mariana Ríos Castillo',     'Mamá',   '4423187402', 'va', '3° primaria',   'polo:8:2, falda:8:1, sueter:8:1',              '100%', 'Efectivo',      true),
  ('k02', -89, '16:40', null, 'Diego Ramírez Soto',       'Jorge Ramírez León',        'Papá',   '4422561938', 'ar', '5° primaria',   'polo:10:3, pantalon:10:2',                     '50%',  'Transferencia', false),
  ('k03', -87, '11:05', null, 'Valentina Cruz Mejía',     'Gabriela Mejía Ortiz',      'Mamá',   '4421094576', 'nh', '1° primaria',   'polo:6:2, falda:6:1, pants:6:1',               '100%', 'Tarjeta',       true),
  ('k04', -85, '17:30', null, 'Emiliano García Luna',     'Rosa Luna Paredes',         'Mamá',   '4426738215', 'mv', '6° primaria',   'polo:10:2, sueter:10:1',                       '50%',  'Efectivo',      false),
  -- Octubre
  ('k05', -83, '10:10', null, 'Regina Flores Aguilar',    'Alejandro Flores Vega',     'Papá',   '4424402861', 'va', '2° kínder',     'polo:4:2, pants:4:1',                          '100%', 'Efectivo',      true),
  ('k06', -82, '15:45', null, 'Santiago Martínez Ibarra', 'Patricia Ibarra Solís',     'Mamá',   '4425519347', 'ar', '1° secundaria', 'polo:14:3, pantalon:14:2, sueter:14:1',        '40%',  'Efectivo',      false),
  ('k07', -80, '12:30', null, 'Ximena Sánchez Prado',     'Luis Sánchez Mora',         'Papá',   '4421276093', 'nh', '4° primaria',   'polo:8:3, falda:8:2',                          '100%', 'Transferencia', true),
  ('k08', -78, '18:15', null, 'Mateo Jiménez Rocha',      'Diana Rocha Delgado',       'Mamá',   '4427803154', 'mv', '2° primaria',   'polo:6:2, sueter:6:1',                         '100%', 'Tarjeta',       true),
  ('k09', -76, '11:40', null, 'Camila Reyes Navarro',     'Verónica Navarro Gil',      'Abuela', '4428145620', 'va', '4° primaria',   'polo:8:2, falda:8:2, sueter:8:1',              '50%',  'Efectivo',      false),
  ('k10', -74, '16:05', 'laura', 'Leonardo Ortiz Campos',    'Fernanda Campos Ruiz',      'Mamá',   '4422938471', 'ar', '3° primaria',   'polo:8:2, pantalon:8:1',                       '100%', 'Efectivo',      true),
  ('k11', -73, '10:50', null, 'Isabella Morales Reyes',   'Verónica Navarro Gil',      'Abuela', '4428145620', 'nh', '1° primaria',   'polo:6:2, pants:6:1, playera-dep:6:2',         '100%', 'Efectivo',      true),
  ('k12', -71, '17:20', null, 'Andrés Castillo Vera',     'Ricardo Castillo Paz',      'Papá',   '4423670518', 'va', '6° primaria',   'polo:10:3, pantalon:10:2, pants:10:1',         '50%',  'Tarjeta',       false),
  ('k13', -68, '12:15', null, 'Renata Domínguez Salas',   'Claudia Salas Méndez',      'Mamá',   '4429051736', 'mv', '3° kínder',     'polo:4:2, falda:4:1',                          '100%', 'Efectivo',      true),
  ('k14', -66, '15:30', null, 'Sebastián Vargas Cano',    'Miguel Vargas Treviño',     'Papá',   '4421583092', 'ar', '2° secundaria', 'polo:14:2, sueter:14:1, pantalon:14:1',        '50%',  'Efectivo',      false),
  ('k15', -64, '11:20', null, 'Natalia Herrera Fuentes',  'Silvia Fuentes Lara',       'Mamá',   '4426217845', 'nh', '5° primaria',   'polo:10:2, falda:10:1, pants:10:1',            '100%', 'Transferencia', true),
  ('k16', -61, '16:50', null, 'Daniel Ruiz Montes',       'Javier Ruiz Ochoa',         'Papá',   '4424789310', 'va', '1° secundaria', 'polo:12:3, pantalon:12:2, sueter:12:1',        '50%',  'Efectivo',      false),
  ('k17', -58, '10:35', null, 'Valeria Gómez Arriaga',    'Teresa Arriaga Coronado',   'Mamá',   '4425036187', 'mv', '5° primaria',   'polo:10:2, falda:10:2',                        '100%', 'Efectivo',      true),
  ('k18', -56, '17:05', null, 'Emilio Torres Bravo',      'Alicia Bravo Cervantes',    'Mamá',   '4427390452', 'ar', '4° primaria',   'polo:8:2, pantalon:8:2',                       '100%', 'Tarjeta',       true),
  -- Noviembre
  ('k19', -52, '12:00', null, 'Lucía Medina Rangel',      'Óscar Medina Pineda',       'Papá',   '4422817063', 'va', '2° primaria',   'polo:6:2, falda:6:1, pants:6:1',               '50%',  'Transferencia', false),
  ('k20', -50, '16:25', null, 'Tomás Martínez Ibarra',    'Patricia Ibarra Solís',     'Mamá',   '4425519347', 'ar', '4° primaria',   'polo:8:2, pantalon:8:1, chamarra:8:1',         '100%', 'Efectivo',      true),
  ('k21', -48, '11:10', null, 'Paula Núñez Escobar',      'Adriana Escobar Ríos',      'Mamá',   '4428560394', 'nh', '3° primaria',   'polo:8:2, falda:8:1, playera-dep:8:2',         '100%', 'Efectivo',      true),
  ('k22', -46, '15:40', null, 'Iker Navarro Salgado',     'Raúl Navarro Esquivel',     'Papá',   '4423904158', 'mv', '1° secundaria', 'polo:12:2, sueter:12:1, chamarra:12:1',        '50%',  'Tarjeta',       false),
  ('k23', -44, '10:25', 'laura', 'Sofía Hernández Ríos',     'Mariana Ríos Castillo',     'Mamá',   '4423187402', 'va', '3° primaria',   'sueter:8:1, pants:8:1',                        '100%', 'Transferencia', true),
  ('k24', -42, '17:50', null, 'Alejandro Pineda Lozano',  'Gloria Lozano Arce',        'Mamá',   '4421765209', 'ar', '6° primaria',   'polo:10:2, sueter:10:1, chamarra:10:1',        '40%',  'Efectivo',      false),
  ('k25', -40, '12:40', null, 'Mariana Ávila Quiroz',     'Héctor Ávila Benítez',      'Papá',   '4426093847', 'va', '3° kínder',     'polo:4:2, pants:4:1, sueter:4:1',              '100%', 'Efectivo',      true),
  ('k26', -38, '16:10', null, 'Bruno Cárdenas Ponce',     'Elena Ponce Villalobos',    'Mamá',   '4424321576', 'mv', '3° primaria',   'polo:8:2, sueter:8:1',                         '100%', 'Efectivo',      false),
  ('k27', -36, '11:30', null, 'Ana Paula Ríos Mendoza',   'Lorena Mendoza Tapia',      'Mamá',   '4427648913', 'nh', '6° primaria',   'polo:10:3, falda:10:1, pants:10:1',            '50%',  'Efectivo',      false),
  ('k28', -34, '15:55', null, 'Rodrigo Espinoza Cruz',    'Arturo Espinoza Mata',      'Papá',   '4425870231', 'ar', '3° secundaria', 'polo:14:2, pantalon:14:2, chamarra:14:1',      '50%',  'Transferencia', false),
  ('k29', -31, '10:45', null, 'Daniela Herrera Fuentes',  'Silvia Fuentes Lara',       'Mamá',   '4426217845', 'nh', '2° primaria',   'polo:6:2, falda:6:1',                          '100%', 'Tarjeta',       true),
  ('k30', -29, '17:35', null, 'Gael Montoya Ruelas',      'Marisol Ruelas Ortega',     'Mamá',   '4422195468', 'va', '5° primaria',   'polo:10:2, pantalon:10:1, sueter:10:1',        '100%', 'Efectivo',      true),
  ('k31', -27, '12:20', null, 'Emma Salazar Duarte',      'Rocío Duarte Lemus',        'Mamá',   '4428972035', 'mv', '4° primaria',   'polo:8:2, falda:8:1, chamarra:8:1',            '50%',  'Efectivo',      false),
  ('k32', -25, '16:45', null, 'Joaquín Rosales Vidal',    'Fernando Rosales Gutiérrez','Papá',   '4423418796', 'ar', '5° primaria',   'polo:10:2, pantalon:10:2, sueter:10:1',        '100%', 'Transferencia', true),
  ('k33', -23, '11:00', null, 'Victoria León Carrillo',   'Beatriz Carrillo Soto',     'Mamá',   '4421650927', 'va', '1° primaria',   'polo:6:3, falda:6:1, pants:6:1',               '100%', 'Efectivo',      true),
  -- Diciembre (temporada de invierno y regreso a clases de enero)
  ('k34', -21, '15:20', null, 'Santiago Martínez Ibarra', 'Patricia Ibarra Solís',     'Mamá',   '4425519347', 'ar', '1° secundaria', 'chamarra:14:1, sueter:14:1',                   '100%', 'Tarjeta',       true),
  ('k35', -20, '10:30', null, 'Ximena Sánchez Prado',     'Luis Sánchez Mora',         'Papá',   '4421276093', 'nh', '4° primaria',   'pants:8:1, playera-dep:8:2',                   '100%', 'Efectivo',      true),
  ('k36', -18, '17:10', null, 'Fátima Aguirre Bermúdez',  'Liliana Bermúdez Rivas',    'Mamá',   '4426384150', 'mv', '2° secundaria', 'polo:14:2, sueter:14:1, chamarra:14:1, falda:14:1', '50%', 'Transferencia', false),
  ('k37', -17, '12:50', null, 'Hugo Benítez Arellano',    'Martha Arellano Juárez',    'Mamá',   '4424057382', 'va', '4° primaria',   'polo:8:2, pantalon:8:2, sueter:8:1',           '50%',  'Efectivo',      false),
  ('k38', -15, '16:30', 'laura', 'Montserrat Ibáñez Vela',   'Enrique Ibáñez Robles',     'Papá',   '4427219604', 'ar', '2° primaria',   'polo:6:2, pantalon:6:1, chamarra:6:1',         '100%', 'Tarjeta',       true),
  ('k39', -14, '11:15', null, 'Ian Coronado Valdés',      'Pamela Valdés Hinojosa',    'Mamá',   '4425693028', 'mv', '6° primaria',   'polo:10:2, sueter:10:1, chamarra:10:1',        '40%',  'Efectivo',      false),
  ('k40', -12, '15:50', null, 'Ana Sofía Pineda Lozano',  'Gloria Lozano Arce',        'Mamá',   '4421765209', 'ar', '2° primaria',   'polo:6:2, sueter:6:1',                         '100%', 'Efectivo',      true),
  ('k41', -10, '10:40', null, 'Diego Ramírez Soto',       'Jorge Ramírez León',        'Papá',   '4422561938', 'ar', '5° primaria',   'chamarra:10:1, sueter:10:1',                   '50%',  'Efectivo',      false),
  ('k42',  -8, '17:25', null, 'Paulina Treviño Gallardo', 'Mónica Gallardo Rey',       'Mamá',   '4422740819', 'va', '3° secundaria', 'polo:14:3, falda:14:2, sueter:14:1',           '50%',  'Transferencia', false),
  ('k43',  -7, '12:05', null, 'Tadeo Guzmán Esparza',     'Ivonne Esparza Leal',       'Mamá',   '4428306571', 'mv', '1° primaria',   'polo:6:2, sueter:6:1, chamarra:6:1',           '100%', 'Efectivo',      true),
  ('k44',  -5, '16:15', null, 'Abril Cisneros Mora',      'Rubén Cisneros Paredes',    'Papá',   '4423952746', 'nh', '4° primaria',   'polo:8:2, falda:8:2, pants:8:1',               '50%',  'Efectivo',      false),
  ('k45',  -4, '11:35', null, 'Maximiliano Vega Orozco',  'Sandra Orozco Félix',       'Mamá',   '4421408235', 'ar', '3° secundaria', 'polo:14:2, pantalon:14:2, chamarra:14:2',      '50%',  'Tarjeta',       false),
  ('k46',  -2, '17:40', 'laura', 'Elena Montalvo Ruiz',      'Jimena Montalvo Ruiz',      'Mamá',   '4426831590', 'va', '2° kínder',     'polo:4:2, sueter:4:1, pants:4:1',              '100%', 'Efectivo',      true),
  ('k47',  -1, '12:25', null, 'Luis Ángel Paredes Soria', 'Norma Soria Becerra',       'Mamá',   '4424175063', 'mv', '5° primaria',   'polo:10:2, sueter:10:1',                       '50%',  'Transferencia', false),
  -- Hoy (turno abierto)
  ('k48',   0, '10:20', null, 'Carolina Méndez Ugalde',   'Fabiola Ugalde Ramos',      'Mamá',   '4427562318', 'nh', '3° primaria',   'polo:8:2, pants:8:1, playera-dep:8:1',         '100%', 'Efectivo',      true),
  ('k49',   0, '12:40', null, 'Renata Domínguez Salas',   'Claudia Salas Méndez',      'Mamá',   '4429051736', 'mv', '3° kínder',     'sueter:4:1, chamarra:4:1',                     '50%',  'Tarjeta',       false)
) as p (k, dia, hora, quien, alumno, tutor, parentesco, tel, escuela, grado, lineas, anticipo, metodo, se_lleva);

-- Seguimiento de pedidos: abonos, entregas, taller, correcciones
insert into demo_eventos (dia, hora, tipo, k, quien, a)
select s.dia, s.hora::time, s.tipo, s.k, s.quien,
       jsonb_build_object('monto', s.monto, 'metodo', s.metodo, 'se_lleva', s.se_lleva, 'texto', s.texto)
from (values
  ('k02', -82, '17:10', null,    'abono',    'resto', 'Efectivo',      true,  null),
  ('k04', -78, '12:00', null,    'abono',    'resto', 'Tarjeta',       true,  null),
  ('k06', -75, '16:20', null,    'abono',    '1000',  'Transferencia', false, null),
  ('k09', -70, '11:15', null,    'abono',    'resto', 'Efectivo',      true,  null),
  ('k06', -66, '18:00', null,    'abono',    'resto', 'Efectivo',      true,  null),
  ('k12', -64, '17:45', null,    'abono',    'resto', 'Tarjeta',       true,  null),
  ('k14', -63, '13:00', 'laura', 'cancelar', null,    null,            null,  'El alumno se cambió de escuela; se le devolvió el anticipo'),
  ('k16', -55, '18:10', null,    'abono',    'resto', 'Transferencia', true,  null),
  ('k19', -45, '12:30', null,    'abono',    'resto', 'Efectivo',      true,  null),
  ('k22', -39, '16:15', null,    'abono',    'resto', 'Tarjeta',       true,  null),
  ('k26', -38, '16:14', null,    'anular',   null,    null,            null,  'Se capturó en efectivo, pero el cliente pagó con tarjeta'),
  ('k26', -38, '16:16', null,    'abono',    'resto', 'Tarjeta',       true,  null),
  ('k24', -35, '18:05', null,    'abono',    'resto', 'Transferencia', true,  null),
  ('k27', -29, '11:50', null,    'abono',    'resto', 'Efectivo',      true,  null),
  ('k28', -27, '16:30', null,    'abono',    'resto', 'Transferencia', true,  null),
  ('k28', -24, '13:30', null,    'taller',   null,    null,            null,  null),
  ('k28', -23, '17:20', null,    'entrega',  null,    null,            null,  'Llegó del taller'),
  ('k31', -20, '12:45', null,    'abono',    'resto', 'Tarjeta',       true,  null),
  ('k36', -11, '17:30', null,    'abono',    'resto', 'Transferencia', true,  null),
  ('k37', -10, '13:10', null,    'abono',    'resto', 'Efectivo',      true,  null),
  ('k39',  -6, '11:40', null,    'abono',    'resto', 'Transferencia', true,  null),
  ('k41',  -3, '11:00', null,    'abono',    'resto', 'Tarjeta',       false, null),
  ('k42',  -3, '17:15', null,    'abono',    '500',   'Efectivo',      false, null),
  ('k44',   0, '11:10', null,    'abono',    '400',   'Efectivo',      false, null)
) as s (k, dia, hora, quien, tipo, monto, metodo, se_lleva, texto);

-- Compras de mercancía (las registra la gerente). Renglones 'escuela-prenda:talla:cantidad:costo'
insert into demo_eventos (dia, hora, tipo, k, quien, a)
select c.dia, c.hora::time, 'compra', c.k, 'laura',
       jsonb_build_object('proveedor', c.proveedor, 'factura', c.factura, 'pago', c.pago, 'dias', c.dias, 'lineas', c.lineas, 'notas', c.notas)
from (values
  ('c1', -70, '11:00', 'Confecciones Santa Rita',   'CSR-2210', 'credito', 30,
     'va-polo:8:10:125, va-polo:10:10:125, ar-polo:8:10:130, mv-polo:6:10:120', 'Resurtido de playeras para las tallas que más se venden.'),
  ('c2', -55, '10:30', 'Deportivos Cumbre',         'DC-0871',  'contado', 0,
     'va-pants:6:6:215, va-pants:8:6:215, nh-pants:8:6:205, nh-playera-dep:8:10:95', null),
  ('c3', -38, '10:15', 'Tejidos y Punto del Bajío', 'TPB-4419', 'credito', 30,
     'va-sueter:8:6:235, va-sueter:10:6:235, ar-sueter:10:6:250, ar-sueter:14:4:250, mv-sueter:10:6:230, mv-sueter:14:4:230', 'Suéteres para la temporada de frío.'),
  ('c4', -24, '10:40', 'Confecciones Santa Rita',   'CSR-2287', 'credito', 30,
     'ar-chamarra:10:5:295, ar-chamarra:14:4:295, mv-chamarra:6:4:285, mv-chamarra:8:5:285, mv-chamarra:14:4:285', 'Chamarras de invierno.'),
  ('c5', -12, '10:20', 'Tejidos y Punto del Bajío', 'TPB-4502', 'credito', 30,
     'va-sueter:4:5:235, va-sueter:14:4:235, ar-sueter:6:5:250, mv-sueter:6:5:230', null),
  ('c6',  -4, '10:10', 'Confecciones Santa Rita',   'CSR-2301', 'contado', 0,
     'va-falda:8:6:190, va-falda:10:6:190, va-pantalon:10:6:185, nh-falda:8:6:175', 'Reposición para el regreso a clases de enero.')
) as c (k, dia, hora, proveedor, factura, pago, dias, lineas, notas);

-- Cuentas por pagar de insumos (bordado, telas, avíos)
insert into demo_eventos (dia, hora, tipo, k, quien, a)
select c.dia, c.hora::time, 'cuenta', c.k, 'laura',
       jsonb_build_object('proveedor', c.proveedor, 'tipo', c.tipo, 'concepto', c.concepto, 'factura', c.factura,
                          'monto', c.monto, 'dias', c.dias, 'notas', c.notas)
from (values
  ('m1', -80, '13:00', 'Bordados Express Querétaro', 'Bordado', 'Bordado de escudo en 180 playeras polo (4 escuelas)', 'BEQ-1130', 3240.00, 15, null),
  ('m2', -62, '12:30', 'Textiles Galván',            'Telas',   '60 m de gabardina azul marino para pantalón',          'TG-50713', 8940.00, 15, null),
  ('m3', -35, '12:00', 'Avíos La Aguja',             'Avíos',   'Botones, cierres y etiquetas de talla',                'ALA-338',  1286.40, 0,  'Pagado al recibir.'),
  ('m4', -16, '13:20', 'Bordados Express Querétaro', 'Bordado', 'Bordado de escudo en 120 chamarras y suéteres',        'BEQ-1198', 2880.00, 15, null),
  ('m5',  -9, '12:20', 'Avíos La Aguja',             'Avíos',   'Hilo, etiquetas y bolsas para empaque',                'ALA-361',   850.00, 0,  null),
  ('m6',  -6, '12:40', 'Textiles Galván',            'Telas',   '80 m de tela piqué blanca para playera polo',          'TG-51022', 11760.00, 15, 'Para la maquila de enero.')
) as c (k, dia, hora, proveedor, tipo, concepto, factura, monto, dias, notas);

-- Pagos a proveedores ('resto' = lo que falta; '40%' = parcial)
insert into demo_eventos (dia, hora, tipo, k, quien, a)
select p.dia, p.hora::time, 'pago', p.k, 'laura',
       jsonb_build_object('monto', p.monto, 'metodo', p.metodo, 'referencia', p.referencia, 'de_caja', p.de_caja)
from (values
  ('m1', -66, '10:30', 'resto', 'Transferencia', 'SPEI 4830291',      false),
  ('c1', -42, '10:30', 'resto', 'Transferencia', 'SPEI 5102874',      false),
  ('m2', -48, '11:00', 'resto', 'Cheque',        'Cheque 000184',     false),
  ('m3', -35, '12:05', 'resto', 'Efectivo',      null,                false),
  ('c3', -20, '10:00', '50%',   'Transferencia', 'SPEI 6017733',      false),
  ('c4', -10, '10:30', '40%',   'Transferencia', 'SPEI 6290418',      false),
  ('m5',  -9, '12:30', 'resto', 'Efectivo',      'Pagado en mostrador', true),
  ('c3',  -9, '10:15', 'resto', 'Transferencia', 'SPEI 6311092',      false),
  ('m4',  -2, '10:45', 'resto', 'Transferencia', 'SPEI 6488120',      false)
) as p (k, dia, hora, monto, metodo, referencia, de_caja);

-- Ajustes de inventario
insert into demo_eventos (dia, hora, tipo, quien, a)
select a.dia, a.hora::time, 'ajuste', 'laura',
       jsonb_build_object('escuela', a.escuela, 'prenda', a.prenda, 'talla', a.talla, 'cantidad', a.cantidad, 'motivo', a.motivo)
from (values
  (-60, '09:30', 'mv', 'polo',  8, -1, 'Merma: playera manchada en exhibición'),
  (-20, '09:15', 'va', 'pants', 6,  1, 'Conteo físico: pieza que no se había registrado')
) as a (dia, hora, escuela, prenda, talla, cantidad, motivo);

-- Se ejecutan en orden cronológico con las reglas de la API
do $$
declare ev record; t timestamptz; q text;
begin
  for ev in select * from demo_eventos order by dia, hora, orden loop
    t := pg_temp.f(ev.dia, ev.hora);
    q := coalesce(ev.quien, case when ev.hora < time '15:00' then 'carlos' else 'daniela' end);
    begin
      case ev.tipo
        when 'pedido' then
          perform pg_temp.pedido(ev.k, t, q, ev.a->>'alumno', ev.a->>'tutor', ev.a->>'parentesco', ev.a->>'tel', ev.a->>'escuela',
                                 ev.a->>'grado', ev.a->>'lineas', ev.a->>'anticipo', ev.a->>'metodo', (ev.a->>'se_lleva')::boolean);
        when 'abono' then
          perform pg_temp.abono(ev.k, t, q, ev.a->>'monto', ev.a->>'metodo', (ev.a->>'se_lleva')::boolean);
        when 'entrega' then perform pg_temp.entrega(ev.k, t, q, ev.a->>'texto');
        when 'taller' then perform pg_temp.taller(ev.k, t, q);
        when 'anular' then perform pg_temp.anular(ev.k, t, q, ev.a->>'texto');
        when 'cancelar' then perform pg_temp.cancelar(ev.k, t, q, ev.a->>'texto');
        when 'compra' then
          perform pg_temp.compra(ev.k, t, q, ev.a->>'proveedor', ev.a->>'factura', ev.a->>'pago', (ev.a->>'dias')::int,
                                 ev.a->>'lineas', ev.a->>'notas');
        when 'cuenta' then
          perform pg_temp.cuenta(ev.k, t, q, ev.a->>'proveedor', ev.a->>'tipo', ev.a->>'concepto', ev.a->>'factura',
                                 (ev.a->>'monto')::numeric, (ev.a->>'dias')::int, ev.a->>'notas');
        when 'pago' then
          perform pg_temp.pago(ev.k, t, q, ev.a->>'monto', ev.a->>'metodo', ev.a->>'referencia', (ev.a->>'de_caja')::boolean);
        when 'ajuste' then
          perform pg_temp.ajuste(t, q, ev.a->>'escuela', ev.a->>'prenda', (ev.a->>'talla')::int, (ev.a->>'cantidad')::int, ev.a->>'motivo');
      end case;
    exception when others then
      raise exception 'Evento % % (día %, %): %', ev.tipo, coalesce(ev.k, ''), ev.dia, ev.hora, sqlerrm;
    end;
  end loop;
end;
$$;

-- =====================================================================
-- CORTES DE CAJA: matutino (15:00, Carlos) y vespertino (20:00, Daniela)
-- de cada día con movimiento, hasta ayer. Hoy queda el turno abierto.
-- =====================================================================
create temp table demo_cortes_extra (n integer primary key, dif numeric not null default 0, salidas jsonb not null default '[]', obs text) on commit drop;
insert into demo_cortes_extra values
  (4,  0,   '[{"concepto": "Garrafones de agua", "monto": 70}]', null),
  (9,  -20, '[]', 'Faltaron $20: se dio cambio de más en una venta en efectivo.'),
  (15, 0,   '[{"concepto": "Artículos de limpieza", "monto": 138.5}]', null),
  (23, 10,  '[]', 'Sobraron $10; se quedan en la caja.'),
  (31, 0,   '[{"concepto": "Papelería para notas de remisión", "monto": 96}]', null),
  (40, 0,   '[{"concepto": "Garrafones de agua", "monto": 70}]', null);

do $$
declare d integer; t record; v_hasta timestamptz; v_desde timestamptz; v_n integer := 0; x record;
begin
  for d in -92 .. -1 loop
    for t in select * from (values (time '15:00', 'Matutino', 'carlos'), (time '20:00', 'Vespertino', 'daniela')) as v (hora, turno, quien) loop
      v_hasta := pg_temp.f(d, t.hora);
      v_desde := coalesce((select max(hasta) from cortes_caja where empresa_id = pg_temp.e()),
                          ((v_hasta at time zone pg_temp.tz())::date)::timestamp at time zone pg_temp.tz());
      if exists (select 1 from abonos where empresa_id = pg_temp.e()
                    and ((fecha >= v_desde and fecha < v_hasta) or (anulado_en >= v_desde and anulado_en < v_hasta)))
         or exists (select 1 from pedidos where empresa_id = pg_temp.e()
                    and ((fecha >= v_desde and fecha < v_hasta) or (cancelado_en >= v_desde and cancelado_en < v_hasta)))
         or exists (select 1 from pagos_proveedor where empresa_id = pg_temp.e() and de_caja
                    and creado_en >= v_desde and creado_en < v_hasta) then
        v_n := v_n + 1;
        select * into x from demo_cortes_extra where demo_cortes_extra.n = v_n;
        perform pg_temp.corte(v_hasta, t.quien, t.turno, coalesce(x.dif, 0), coalesce(x.salidas, '[]'::jsonb), x.obs);
      end if;
    end loop;
  end loop;
end;
$$;

-- Invitación pendiente (se ve en Usuarios)
insert into invitaciones (empresa_id, email, rol, token_hash, invitado_por, expira_en, creado_en)
values (pg_temp.e(), 'mariana.torres@uniformescolibri.test', 'vendedor',
        encode(extensions.digest(gen_random_uuid()::text, 'sha256'), 'hex'),
        pg_temp.uid('laura'), now() + interval '6 days', now() - interval '1 day');
do $$ begin
  perform pg_temp.log(now() - interval '1 day', 'laura', 'tienda', 'POST /invitaciones', '',
                      'Invitó a mariana.torres@uniformescolibri.test como vendedor');
end $$;

-- Siguientes folios
insert into contadores (empresa_id, clave, siguiente)
select pg_temp.e(), clave, n from demo_folios
union all select pg_temp.e(), 'item', (select count(*) + 1 from inventario_items where empresa_id = pg_temp.e());

-- =====================================================================
-- REVISIÓN: si algo no cuadra, se aborta todo
-- =====================================================================
do $$
declare v text;
begin
  -- Existencia = suma del kárdex, y el último movimiento dice la misma existencia
  select string_agg(format('%s T%s', ii.clave, ex.talla), ', ') into v
    from existencias ex join inventario_items ii on ii.id = ex.item_id
   where ii.empresa_id = pg_temp.e()
     and (ex.existencia <> (select coalesce(sum(cantidad), 0) from movimientos_inventario m where m.item_id = ex.item_id and m.talla = ex.talla)
          or ex.existencia <> coalesce((select m.existencia from movimientos_inventario m where m.item_id = ex.item_id and m.talla = ex.talla
                                         order by m.fecha desc, m.secuencia desc limit 1), 0));
  if v is not null then raise exception 'Kárdex descuadrado: %', v; end if;

  -- Lo apartado siempre está físicamente en tienda
  select string_agg(format('%s T%s', ii.clave, ex.talla), ', ') into v
    from existencias ex join inventario_items ii on ii.id = ex.item_id
   where ii.empresa_id = pg_temp.e() and ex.existencia < pg_temp.apartadas(ex.item_id, ex.talla);
  if v is not null then raise exception 'Más piezas apartadas que en tienda: %', v; end if;

  -- Dinero de cada pedido: abonado <= total y lo entregado está pagado
  select string_agg(folio, ', ') into v from pedidos p
   where empresa_id = pg_temp.e() and cancelado_en is null
     and (pg_temp.abonado(p.id) > pg_temp.total(p.id) or pg_temp.valor_entregado(p.id) > pg_temp.abonado(p.id));
  if v is not null then raise exception 'Pedidos descuadrados: %', v; end if;

  -- Las entregas suman lo que dicen los renglones
  select string_agg(p.folio, ', ') into v from pedido_items pi join pedidos p on p.id = pi.pedido_id
   where p.empresa_id = pg_temp.e()
     and pi.entregadas <> (select coalesce(sum(cantidad), 0) from entrega_items ei where ei.pedido_item_id = pi.id);
  if v is not null then raise exception 'Entregas descuadradas: %', v; end if;

  -- Cuentas por pagar: pagada = sus pagos cubren el monto
  select string_agg(folio, ', ') into v from cuentas_por_pagar c
   where empresa_id = pg_temp.e()
     and c.pagado <> ((select coalesce(sum(monto), 0) from pagos_proveedor pp where pp.cuenta_id = c.id and pp.anulado_en is null) >= c.monto);
  if v is not null then raise exception 'Cuentas por pagar descuadradas: %', v; end if;

  -- Compras = suma de sus renglones = su cuenta por pagar
  select string_agg(co.folio, ', ') into v from compras co join cuentas_por_pagar c on c.id = co.cuenta_id
   where co.empresa_id = pg_temp.e()
     and (co.total <> c.monto
          or co.total <> (select sum(cantidad * costo_unitario) from compra_renglones r where r.compra_id = co.id));
  if v is not null then raise exception 'Compras descuadradas: %', v; end if;

  -- Cortes encadenados: cada uno empieza donde terminó el anterior, con el fondo que dejó
  select string_agg(folio, ', ') into v from (
    select folio, desde, fondo_inicial,
           lag(hasta) over (order by hasta) as hasta_ant, lag(fondo_siguiente) over (order by hasta) as fondo_ant
      from cortes_caja where empresa_id = pg_temp.e()) x
   where hasta_ant is not null and (desde <> hasta_ant or fondo_inicial <> fondo_ant);
  if v is not null then raise exception 'Cortes de caja sin encadenar: %', v; end if;

  -- Cuadre de cada corte: lo esperado = fondo + cobros − devoluciones − salidas − pagos de caja
  select string_agg(folio, ', ') into v from cortes_caja
   where empresa_id = pg_temp.e()
     and (esperado_efectivo <> fondo_inicial + (resumen #>> '{cobros,efectivo}')::numeric - (resumen #>> '{devoluciones,efectivo}')::numeric
                               - total_salidas - (resumen #>> '{pagosProveedor,total}')::numeric + (resumen #>> '{reintegros,total}')::numeric
          or diferencia_efectivo <> declarado_efectivo - esperado_efectivo
          or retiro <> declarado_efectivo - fondo_siguiente);
  if v is not null then raise exception 'Cortes de caja descuadrados: %', v; end if;
end;
$$;

commit;

-- =====================================================================
-- Resumen de la demo
-- =====================================================================
with e as (select 'c0de0000-0000-4000-8000-000000c011b1'::uuid as id),
p as (
  select pe.id, pe.cancelado_en,
         (select sum(i.cantidad * i.precio_unitario) from pedido_items i where i.pedido_id = pe.id) as total,
         (select coalesce(sum(a.monto), 0) from abonos a where a.pedido_id = pe.id and a.anulado_en is null) as abonado
    from pedidos pe, e where pe.empresa_id = e.id
)
select
  (select count(*) from usuarios, e where empresa_id = e.id)                                  as usuarios,
  (select count(*) from escuelas, e where empresa_id = e.id)                                  as escuelas,
  (select count(*) from inventario_items, e where empresa_id = e.id)                          as articulos,
  (select sum(ex.existencia) from existencias ex join inventario_items ii on ii.id = ex.item_id, e
    where ii.empresa_id = e.id)                                                               as piezas_en_tienda,
  (select count(*) from clientes, e where empresa_id = e.id)                                  as clientes,
  (select count(*) from p where cancelado_en is null)                                         as pedidos_vigentes,
  (select count(*) from p where cancelado_en is not null)                                     as pedidos_cancelados,
  (select sum(total) from p where cancelado_en is null)                                       as ventas,
  (select sum(abonado) from p where cancelado_en is null)                                     as cobrado,
  (select sum(total - abonado) from p where cancelado_en is null)                             as saldo_por_cobrar,
  (select count(*) from abonos, e where empresa_id = e.id)                                    as abonos,
  (select count(*) from entregas, e where empresa_id = e.id)                                  as entregas,
  (select count(*) from compras, e where empresa_id = e.id)                                   as compras,
  (select count(*) from cuentas_por_pagar, e where empresa_id = e.id)                         as cuentas_por_pagar,
  (select coalesce(sum(c.monto - coalesce((select sum(pp.monto) from pagos_proveedor pp where pp.cuenta_id = c.id and pp.anulado_en is null), 0)), 0)
     from cuentas_por_pagar c, e where c.empresa_id = e.id)                                   as por_pagar_proveedores,
  (select count(*) from cortes_caja, e where empresa_id = e.id)                               as cortes_de_caja,
  (select count(*) from bitacora, e where empresa_id = e.id)                                  as bitacora;
