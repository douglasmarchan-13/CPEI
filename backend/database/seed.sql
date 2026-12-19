-- =====================================================================
-- CPEI · Datos semilla: empresa de prueba "Uniformes escolares"
--
-- Son los mismos datos de ejemplo que trae el frontend
-- (frontend/src/data/ejemplo.ts y frontend/src/data/contactos.ts).
-- Las fechas se calculan a partir de HOY (hora de Ciudad de México),
-- para que siempre haya cuentas vencidas, por vencer y abonos recientes.
--
-- Ejecútalo después de schema.sql. Se puede volver a ejecutar: borra la
-- empresa de prueba (y todo lo suyo) y la vuelve a crear.
--
-- Usuarios de prueba (cámbiales la contraseña en producción):
--   superadmin@cpei.test / Cpei2026!  (super admin: crea empresas y gerentes)
--   gerente@cpei.test    / Cpei2026!  (gerente de la empresa de prueba)
--   vendedor@cpei.test   / Cpei2026!  (vendedor de la empresa de prueba)
-- =====================================================================

begin;

-- Fecha relativa a hoy: f(-16, '11:20') = hace 16 días a las 11:20 (hora de México)
create or replace function pg_temp.f(dias integer, hora time default '10:00')
returns timestamptz
language sql stable as $$
  select (((now() at time zone 'America/Mexico_City')::date + dias) + hora) at time zone 'America/Mexico_City'
$$;

-- Fecha dentro del mes en curso (si cae en el mes anterior, se recorre al día 1)
create or replace function pg_temp.en_el_mes(dias integer, hora time)
returns timestamptz
language sql stable as $$
  select greatest(
    pg_temp.f(dias, hora),
    (date_trunc('month', now() at time zone 'America/Mexico_City')::date + time '10:00') at time zone 'America/Mexico_City'
  )
$$;

-- Empresa de prueba con id fijo
create or replace function pg_temp.e() returns uuid
language sql immutable as $$ select 'a0000000-0000-4000-8000-000000000001'::uuid $$;

delete from empresas where id = pg_temp.e();

-- ---------------------------------------------------------------------
-- Empresa y usuarios
-- ---------------------------------------------------------------------
insert into empresas (id, nombre, direccion, telefono, rfc)
values (pg_temp.e(), 'Uniformes escolares', 'Av. Hidalgo 214, Col. Centro', '442 215 3080', 'MAVD850312AB4');

insert into usuarios (empresa_id, nombre, email, password_hash, rol) values
  (pg_temp.e(), 'Gerente', 'gerente@cpei.test', extensions.crypt('Cpei2026!', extensions.gen_salt('bf', 10)), 'gerente'),
  (pg_temp.e(), 'Mostrador', 'vendedor@cpei.test', extensions.crypt('Cpei2026!', extensions.gen_salt('bf', 10)), 'vendedor');

-- Super admin de prueba (sin empresa). Si ya existe, no se toca.
insert into usuarios (empresa_id, nombre, email, password_hash, rol)
select null, 'Super admin de prueba', 'superadmin@cpei.test', extensions.crypt('Cpei2026!', extensions.gen_salt('bf', 10)), 'super_admin'
where not exists (select 1 from usuarios where lower(email) = 'superadmin@cpei.test');

-- ---------------------------------------------------------------------
-- Escuelas y prendas
-- ---------------------------------------------------------------------
insert into escuelas (empresa_id, clave, nombre, corto, chip, punto, orden) values
  (pg_temp.e(), 'bj', 'Colegio Benito Juárez',              'Benito Juárez', 'bg-sky-100 text-sky-800',       'bg-sky-500',    1),
  (pg_temp.e(), 'mh', 'Instituto Miguel Hidalgo',           'Inst. Hidalgo', 'bg-violet-100 text-violet-800', 'bg-violet-500', 2),
  (pg_temp.e(), 'sj', 'Primaria Sor Juana Inés de la Cruz', 'Sor Juana',     'bg-pink-100 text-pink-800',     'bg-pink-500',   3),
  (pg_temp.e(), 'cv', 'Colegio Cervantes',                  'Cervantes',     'bg-indigo-100 text-indigo-800', 'bg-indigo-500', 4);

insert into prendas (empresa_id, clave, nombre, aumento_por_talla) values
  (pg_temp.e(), 'polo',          'Playera polo blanca con escudo', 10),
  (pg_temp.e(), 'sueter',        'Suéter tejido azul marino',      20),
  (pg_temp.e(), 'falda',         'Falda escolar tableada',         15),
  (pg_temp.e(), 'pantalon-azul', 'Pantalón de vestir azul marino', 15),
  (pg_temp.e(), 'pantalon-gris', 'Pantalón de vestir gris',        15),
  (pg_temp.e(), 'pants',         'Pants deportivo',                15);

-- ---------------------------------------------------------------------
-- Inventario (existencia actual por talla: T4, T6, T8, T10, T12, T14)
-- ---------------------------------------------------------------------
create temp table semilla_inventario (clave text, escuela text, prenda text, precio numeric, t integer[]) on commit drop;
insert into semilla_inventario values
  ('I01', 'bj', 'polo',          240, '{6,12,3,9,2,5}'),
  ('I02', 'bj', 'sueter',        420, '{4,7,5,1,6,3}'),
  ('I03', 'bj', 'falda',         360, '{5,2,8,6,4,0}'),
  ('I04', 'bj', 'pantalon-azul', 340, '{4,6,7,5,3,4}'),
  ('I05', 'mh', 'polo',          230, '{8,10,11,2,7,4}'),
  ('I06', 'mh', 'sueter',        450, '{3,5,6,4,5,0}'),
  ('I07', 'mh', 'pantalon-gris', 330, '{5,6,4,0,6,7}'),
  ('I08', 'sj', 'polo',          210, '{9,3,10,6,8,5}'),
  ('I09', 'sj', 'falda',         320, '{4,5,6,2,5,4}'),
  ('I10', 'sj', 'pants',         390, '{6,4,5,7,3,6}'),
  ('I11', 'cv', 'polo',          220, '{2,9,7,8,6,5}'),
  ('I12', 'cv', 'sueter',        410, '{5,4,6,5,2,4}'),
  ('I13', 'cv', 'falda',         330, '{1,6,5,4,7,3}'),
  ('I14', 'cv', 'pantalon-azul', 330, '{6,5,3,6,4,5}');

insert into inventario_items (empresa_id, clave, escuela_id, prenda_id, precio)
select pg_temp.e(), s.clave, es.id, pr.id, s.precio
from semilla_inventario s
join escuelas es on es.empresa_id = pg_temp.e() and es.clave = s.escuela
join prendas pr on pr.empresa_id = pg_temp.e() and pr.clave = s.prenda
order by s.clave;

insert into existencias (item_id, talla, existencia)
select ii.id, tl.talla, s.t[tl.n]
from semilla_inventario s
join inventario_items ii on ii.empresa_id = pg_temp.e() and ii.clave = s.clave
cross join unnest(array[4, 6, 8, 10, 12, 14]) with ordinality as tl (talla, n);

-- ---------------------------------------------------------------------
-- Proveedores (catálogo de contactos)
-- ---------------------------------------------------------------------
insert into proveedores (empresa_id, nombre, contacto, tel, ciudad, rfc, banco, clabe, credito) values
  (pg_temp.e(), 'Tejidos Finos de Moroleón',       'Ing. Raúl Guzmán',   '4454571208', 'Moroleón, Gto.',    'TFM120815KP3',  'BBVA',      '012225001145678931', '30 días'),
  (pg_temp.e(), 'Textiles La Estrella',            'Sra. Leticia Arce',  '3336142290', 'Guadalajara, Jal.', 'TLE980301AB7',  'Banorte',   '072320007745128869', '15 días'),
  (pg_temp.e(), 'Maquiladora Hermanos Ramírez',    'Héctor Ramírez',     '4423106677', 'Querétaro, Qro.',   'MHR150622QW1',  'Santander', '014680655012347781', '30 días'),
  (pg_temp.e(), 'Bordados El Escudo',              'Daniela Ortega',     '4421907734', 'Querétaro, Qro.',   'BEE170910LM5',  'BanCoppel', '137680100234567899', '15 días'),
  (pg_temp.e(), 'Distribuidora Textil del Centro', 'Lic. Fernando Peña', '5557021145', 'CDMX',              'DTC090214RT8',  'Banamex',   '002180701234567894', '30 días'),
  (pg_temp.e(), 'Avíos y Botones del Bajío',       'Martha Salinas',     '4777158830', 'León, Gto.',        'ABB110505HG2',  'BBVA',      '012225009988776652', '30 días'),
  (pg_temp.e(), 'Confecciones Lupita',             'Guadalupe Torres',   '4421650098', 'Querétaro, Qro.',   'TOGG800412JK9', 'Banorte',   '072680004455667781', '15 días'),
  -- Proveedor sin datos de contacto (se dio de alta desde una compra)
  (pg_temp.e(), 'Uniformes Escolares del Bajío',   null, null, null, null, null, null, null);

-- ---------------------------------------------------------------------
-- Cuentas por pagar (insumos)
-- ---------------------------------------------------------------------
insert into cuentas_por_pagar (empresa_id, folio, proveedor_id, tipo, concepto, factura, monto, fecha_compra, vence, pagado, fecha_pago, notas)
select pg_temp.e(), c.folio, p.id, c.tipo, c.concepto, c.factura, c.monto, c.compra, c.vence, c.fecha_pago is not null, c.fecha_pago, c.notas
from (values
  ('CP-0001', 'Tejidos Finos de Moroleón', 'Tejido', '120 suéteres tejidos azul marino (tallas 4–14)', 'A-3381', 28800,
     pg_temp.f(-33), pg_temp.f(-3), null::timestamptz, 'Incluye flete a tienda. Pidieron confirmar el pago por WhatsApp.'),
  ('CP-0002', 'Textiles La Estrella', 'Telas', '85 m gabardina azul marino y gris para pantalón', 'F-10294', 10200,
     pg_temp.f(-13), pg_temp.f(2), null, null),
  ('CP-0003', 'Maquiladora Hermanos Ramírez', 'Maquila', 'Maquila de 150 faldas tableadas', 'MHR-552', 13500,
     pg_temp.f(-23), pg_temp.f(7), null, 'Faltan 30 faldas por entregar (tallas 12 y 14).'),
  ('CP-0004', 'Bordados El Escudo', 'Bordado', 'Bordado de escudo en 300 playeras (4 escuelas)', 'B-0871', 5400,
     pg_temp.f(-3), pg_temp.f(12), null, null),
  ('CP-0005', 'Distribuidora Textil del Centro', 'Telas', '200 m tela piqué blanca para playera polo', 'DTC-7740', 14600,
     pg_temp.f(-10), pg_temp.f(20), null, null),
  ('CP-0006', 'Avíos y Botones del Bajío', 'Avíos', 'Botones, cierres, etiquetas de talla y bolsas', 'AB-2210', 1850,
     pg_temp.f(-3), pg_temp.f(27), null, null),
  ('CP-0007', 'Confecciones Lupita', 'Maquila', 'Maquila de 200 playeras polo', 'CL-0412', 8000,
     pg_temp.f(-24), pg_temp.f(-9), pg_temp.f(-10, '13:00'), null),
  ('CP-0008', 'Textiles La Estrella', 'Telas', '60 m tela de cuadros para falda', 'F-10188', 7800,
     pg_temp.f(-30), pg_temp.f(-15), pg_temp.f(-16), null)
) as c (folio, proveedor, tipo, concepto, factura, monto, compra, vence, fecha_pago, notas)
join proveedores p on p.empresa_id = pg_temp.e() and p.nombre = c.proveedor;

-- ---------------------------------------------------------------------
-- Compras de mercancía (dentro del mes en curso)
-- La existencia de arriba ya incluye estas piezas: el kárdex registra
-- "Inventario inicial" sin ellas y luego la entrada de cada compra.
-- ---------------------------------------------------------------------
create temp table semilla_compra_renglones (compra text, orden integer, item text, talla smallint, cantidad integer, costo numeric) on commit drop;
insert into semilla_compra_renglones values
  ('C-0001', 0, 'I02', 6, 5, 260),
  ('C-0001', 1, 'I02', 8, 4, 260),
  ('C-0001', 2, 'I03', 8, 6, 210),
  ('C-0002', 0, 'I05', 6, 8, 135),
  ('C-0002', 1, 'I05', 8, 8, 135),
  ('C-0002', 2, 'I08', 8, 6, 120);

create temp table semilla_compras (folio text, proveedor text, factura text, fecha timestamptz, pago text, vence timestamptz, cuenta text, notas text) on commit drop;
insert into semilla_compras values
  ('C-0001', 'Uniformes Escolares del Bajío', 'UEB-1187', pg_temp.en_el_mes(-6, '12:00'), 'credito', pg_temp.f(15), 'CP-0009',
   'Reposición para Benito Juárez antes del regreso a clases.'),
  ('C-0002', 'Confecciones Lupita', 'CL-0438', pg_temp.en_el_mes(-2, '11:00'), 'contado', null, 'CP-0010', null);

-- Cuenta por pagar de cada compra (la de contado ya queda pagada)
insert into cuentas_por_pagar (empresa_id, folio, proveedor_id, tipo, concepto, factura, monto, fecha_compra, vence, pagado, fecha_pago, notas)
select pg_temp.e(), c.cuenta, p.id, 'Prendas',
       format('Compra %s: %s piezas · %s', c.folio, r.piezas, r.prendas),
       c.factura, r.total, c.fecha, coalesce(c.vence, c.fecha),
       c.pago = 'contado', case when c.pago = 'contado' then c.fecha end, c.notas
from semilla_compras c
join proveedores p on p.empresa_id = pg_temp.e() and p.nombre = c.proveedor
join lateral (
  select sum(sr.cantidad) as piezas,
         sum(sr.cantidad * sr.costo) as total,
         (select string_agg(x.nombre, ', ' order by x.primero)
            from (select pr.nombre, min(sr2.orden) as primero
                    from semilla_compra_renglones sr2
                    join inventario_items ii on ii.empresa_id = pg_temp.e() and ii.clave = sr2.item
                    join prendas pr on pr.id = ii.prenda_id
                   where sr2.compra = c.folio
                   group by pr.nombre) x) as prendas
  from semilla_compra_renglones sr
  where sr.compra = c.folio
) r on true;

insert into compras (empresa_id, folio, fecha, proveedor_id, factura, total, pago, cuenta_id, notas)
select pg_temp.e(), c.folio, c.fecha, p.id, c.factura, cp.monto, c.pago, cp.id, c.notas
from semilla_compras c
join proveedores p on p.empresa_id = pg_temp.e() and p.nombre = c.proveedor
join cuentas_por_pagar cp on cp.empresa_id = pg_temp.e() and cp.folio = c.cuenta;

insert into compra_renglones (compra_id, orden, item_id, talla, cantidad, costo_unitario)
select co.id, sr.orden, ii.id, sr.talla, sr.cantidad, sr.costo
from semilla_compra_renglones sr
join compras co on co.empresa_id = pg_temp.e() and co.folio = sr.compra
join inventario_items ii on ii.empresa_id = pg_temp.e() and ii.clave = sr.item;

-- ---------------------------------------------------------------------
-- Pagos a proveedores: las cuentas pagadas, por el total; CP-0001, un pago parcial
-- ---------------------------------------------------------------------
insert into pagos_proveedor (empresa_id, cuenta_id, monto, fecha, metodo, referencia)
select c.empresa_id, c.id, c.monto, c.fecha_pago,
       case when c.tipo = 'Prendas' then 'Efectivo' else 'Transferencia' end, null
from cuentas_por_pagar c
where c.empresa_id = pg_temp.e() and c.pagado;

insert into pagos_proveedor (empresa_id, cuenta_id, monto, fecha, metodo, referencia)
select c.empresa_id, c.id, 10000, pg_temp.f(-12, '12:30'), 'Transferencia', 'SPEI 0048213'
from cuentas_por_pagar c
where c.empresa_id = pg_temp.e() and c.folio = 'CP-0001';

-- Último costo de compra por pieza
update inventario_items ii
set costo = sr.costo
from semilla_compra_renglones sr
where ii.empresa_id = pg_temp.e() and ii.clave = sr.item;

-- Kárdex: inventario inicial (existencia actual menos lo que entró por compras)
insert into movimientos_inventario (empresa_id, item_id, talla, tipo, cantidad, existencia, motivo, fecha)
select pg_temp.e(), x.item_id, x.talla, 'entrada', x.inicial, x.inicial, 'Inventario inicial', pg_temp.f(-45, '09:00')
from (
  select ex.item_id, ex.talla,
         ex.existencia - coalesce((select sum(sr.cantidad)
                                     from semilla_compra_renglones sr
                                    where sr.item = ii.clave and sr.talla = ex.talla), 0) as inicial
  from existencias ex
  join inventario_items ii on ii.id = ex.item_id
  where ii.empresa_id = pg_temp.e()
) x
where x.inicial > 0;

-- Kárdex: entradas por compra
insert into movimientos_inventario (empresa_id, item_id, talla, tipo, cantidad, existencia, motivo, referencia, fecha)
select pg_temp.e(), ii.id, sr.talla, 'entrada', sr.cantidad, ex.existencia,
       format('Compra %s · %s', c.folio, c.proveedor), c.factura, c.fecha
from semilla_compra_renglones sr
join semilla_compras c on c.folio = sr.compra
join inventario_items ii on ii.empresa_id = pg_temp.e() and ii.clave = sr.item
join existencias ex on ex.item_id = ii.id and ex.talla = sr.talla
order by c.fecha, sr.orden;

-- ---------------------------------------------------------------------
-- Pedidos de clientes
-- ---------------------------------------------------------------------
insert into pedidos (empresa_id, folio, alumno, tutor, parentesco, tel, escuela_id, grado, fecha)
select pg_temp.e(), p.folio, p.alumno, p.tutor, p.parentesco, p.tel, es.id, p.grado, pg_temp.f(p.dia)
from (values
  ('P-1041', 'Sofía Hernández López',  'Mariana López',      'Mamá',   '4421837265', 'bj', '3° primaria',   -16),
  ('P-1042', 'Diego Ramírez Torres',   'Jorge Ramírez',      'Papá',   '4422904418', 'mh', '5° primaria',   -14),
  ('P-1043', 'Valentina Cruz Morales', 'Gabriela Morales',   'Mamá',   '4421156093', 'sj', '1° primaria',   -20),
  ('P-1044', 'Emiliano García Ruiz',   'Rosa Ruiz',          'Mamá',   '4423378120', 'bj', '6° primaria',   -3),
  ('P-1045', 'Regina Flores Mendoza',  'Alejandro Flores',   'Papá',   '4424410287', 'cv', '3° kínder',     -10),
  ('P-1046', 'Santiago Martínez Vega', 'Patricia Vega',      'Mamá',   '4425527713', 'mh', '1° secundaria', -1),
  ('P-1047', 'Ximena Sánchez Ortiz',   'Luis Sánchez',       'Papá',   '4421093356', 'sj', '4° primaria',   -6),
  ('P-1048', 'Mateo Jiménez Castro',   'Laura Castro',       'Mamá',   '4426628841', 'cv', '2° primaria',   -4),
  ('P-1049', 'Camila Reyes Domínguez', 'Verónica Domínguez', 'Abuela', '4427731905', 'bj', '2° primaria',   -1)
) as p (folio, alumno, tutor, parentesco, tel, escuela, grado, dia)
join escuelas es on es.empresa_id = pg_temp.e() and es.clave = p.escuela;

-- Renglones: (pedido, índice, prenda, talla, cantidad, entregadas, en taller).
-- El precio sale del inventario: precio base + aumento por cada talla arriba de la 4.
insert into pedido_items (pedido_id, indice, item_id, prenda, talla, cantidad, precio_unitario, entregadas, en_taller)
select pe.id, i.indice, ii.id, pr.nombre, i.talla, i.cantidad,
       ii.precio + pr.aumento_por_talla * (array_position(array[4, 6, 8, 10, 12, 14], i.talla::int) - 1),
       i.entregadas, i.en_taller
from (values
  ('P-1041', 0, 'polo',          8,  2, 2, 0),
  ('P-1041', 1, 'sueter',        8,  1, 0, 0),
  ('P-1041', 2, 'falda',         8,  1, 0, 0),
  ('P-1042', 0, 'polo',          10, 3, 2, 0),
  ('P-1042', 1, 'pantalon-gris', 10, 2, 0, 2),
  ('P-1043', 0, 'polo',          6,  2, 2, 0),
  ('P-1043', 1, 'falda',         6,  1, 1, 0),
  ('P-1043', 2, 'pants',         6,  1, 1, 0),
  ('P-1044', 0, 'sueter',        12, 1, 1, 0),
  ('P-1044', 1, 'pantalon-azul', 12, 2, 0, 0),
  ('P-1045', 0, 'polo',          4,  2, 0, 0),
  ('P-1045', 1, 'falda',         4,  1, 0, 0),
  ('P-1045', 2, 'sueter',        4,  1, 0, 0),
  ('P-1046', 0, 'sueter',        14, 1, 0, 1),
  ('P-1046', 1, 'polo',          14, 2, 0, 0),
  ('P-1047', 0, 'polo',          10, 3, 3, 0),
  ('P-1047', 1, 'falda',         10, 2, 0, 0),
  ('P-1048', 0, 'polo',          8,  2, 2, 0),
  ('P-1048', 1, 'pantalon-azul', 8,  1, 1, 0),
  ('P-1049', 0, 'polo',          6,  2, 0, 0),
  ('P-1049', 1, 'falda',         6,  1, 0, 0)
) as i (pedido, indice, prenda, talla, cantidad, entregadas, en_taller)
join pedidos pe on pe.empresa_id = pg_temp.e() and pe.folio = i.pedido
join prendas pr on pr.empresa_id = pg_temp.e() and pr.clave = i.prenda
join inventario_items ii on ii.escuela_id = pe.escuela_id and ii.prenda_id = pr.id;

-- Abonos. Los de P-1043 (R-1205) y P-1048 (R-1208) liquidan el pedido.
insert into abonos (empresa_id, pedido_id, folio, fecha, monto, metodo)
select pg_temp.e(), pe.id, a.folio, a.fecha, a.monto, a.metodo
from (values
  ('P-1041', 'R-1202', pg_temp.f(-16, '11:20'), 500, 'Efectivo'),
  ('P-1042', 'R-1203', pg_temp.f(-14, '17:05'), 400, 'Efectivo'),
  ('P-1042', 'R-1207', pg_temp.f(-5, '12:40'),  300, 'Transferencia'),
  ('P-1043', 'R-1201', pg_temp.f(-20, '09:45'), 600, 'Efectivo'),
  ('P-1043', 'R-1205', pg_temp.f(-8, '13:15'),  580, 'Tarjeta'),
  ('P-1044', 'R-1209', pg_temp.f(-3, '10:10'),  200, 'Efectivo'),
  ('P-1045', 'R-1204', pg_temp.f(-10, '16:30'), 300, 'Efectivo'),
  ('P-1045', 'R-1210', pg_temp.f(-2, '18:00'),  300, 'Transferencia'),
  ('P-1047', 'R-1206', pg_temp.f(-6, '11:00'),  700, 'Efectivo'),
  ('P-1048', 'R-1208', pg_temp.f(-4, '09:30'),  840, 'Tarjeta'),
  ('P-1049', 'R-1211', pg_temp.f(-1, '12:25'),  250, 'Efectivo')
) as a (pedido, folio, fecha, monto, metodo)
join pedidos pe on pe.empresa_id = pg_temp.e() and pe.folio = a.pedido;

-- Entregas: lo que el cliente ya se llevó
insert into entregas (empresa_id, pedido_id, folio, fecha, nota)
select pg_temp.e(), pe.id, en.folio, en.fecha, en.nota
from (values
  ('P-1041', 'E-0001', pg_temp.f(-16, '11:20'), 'Entrega parcial'),
  ('P-1042', 'E-0002', pg_temp.f(-14, '17:05'), 'Entrega parcial'),
  ('P-1043', 'E-0003', pg_temp.f(-8, '13:15'),  'Al liquidar'),
  ('P-1044', 'E-0004', pg_temp.f(-3, '10:10'),  'Entrega parcial'),
  ('P-1047', 'E-0005', pg_temp.f(-6, '11:00'),  'Entrega parcial'),
  ('P-1048', 'E-0006', pg_temp.f(-4, '09:30'),  'Al liquidar')
) as en (pedido, folio, fecha, nota)
join pedidos pe on pe.empresa_id = pg_temp.e() and pe.folio = en.pedido;

insert into entrega_items (entrega_id, pedido_item_id, indice, prenda, talla, cantidad, descontadas)
select en.id, pi.id, pi.indice, pi.prenda, pi.talla, pi.entregadas, pi.entregadas
from entregas en
join pedido_items pi on pi.pedido_id = en.pedido_id and pi.entregadas > 0
where en.empresa_id = pg_temp.e()
order by en.folio, pi.indice;

-- ---------------------------------------------------------------------
-- Siguientes folios
-- ---------------------------------------------------------------------
insert into contadores (empresa_id, clave, siguiente) values
  (pg_temp.e(), 'pedido',  1050),
  (pg_temp.e(), 'recibo',  1212),
  (pg_temp.e(), 'entrega', 7),
  (pg_temp.e(), 'compra',  3),
  (pg_temp.e(), 'cuenta',  11),
  (pg_temp.e(), 'item',    15);

-- ---------------------------------------------------------------------
-- Vendedor de cada operación (para el dashboard del gerente por vendedor):
-- pedidos alternados entre el mostrador y el gerente; cada abono y entrega,
-- de quien levantó su pedido.
-- ---------------------------------------------------------------------
with u as (
  select (select id from usuarios where lower(email) = 'vendedor@cpei.test') as vendedor,
         (select id from usuarios where lower(email) = 'gerente@cpei.test') as gerente
), p as (
  select id, row_number() over (order by folio) as n from pedidos where empresa_id = pg_temp.e()
)
update pedidos pe set usuario_id = case when p.n % 3 = 0 then u.gerente else u.vendedor end
  from p, u where pe.id = p.id;
update abonos a set usuario_id = pe.usuario_id from pedidos pe where pe.id = a.pedido_id and a.empresa_id = pg_temp.e();
update entregas en set usuario_id = pe.usuario_id from pedidos pe where pe.id = en.pedido_id and en.empresa_id = pg_temp.e();

commit;

-- Resumen de lo cargado
select
  (select count(*) from escuelas where empresa_id = 'a0000000-0000-4000-8000-000000000001') as escuelas,
  (select count(*) from inventario_items where empresa_id = 'a0000000-0000-4000-8000-000000000001') as prendas_en_inventario,
  (select sum(ex.existencia) from existencias ex join inventario_items ii on ii.id = ex.item_id
    where ii.empresa_id = 'a0000000-0000-4000-8000-000000000001') as piezas_en_tienda,
  (select count(*) from pedidos where empresa_id = 'a0000000-0000-4000-8000-000000000001') as pedidos,
  (select count(*) from abonos where empresa_id = 'a0000000-0000-4000-8000-000000000001') as abonos,
  (select count(*) from cuentas_por_pagar where empresa_id = 'a0000000-0000-4000-8000-000000000001') as cuentas_por_pagar,
  (select count(*) from compras where empresa_id = 'a0000000-0000-4000-8000-000000000001') as compras;
