-- =====================================================================
-- CPEI · Migración 008: mínimos para el aviso de poco inventario.
-- Cada tienda elige con cuántas piezas libres (existencia menos lo apartado
-- para pedidos) se avisa que una talla hay que resurtirla (antes, 3 fijo).
-- Cada artículo puede tener su propio mínimo; vacío = el de la tienda.
-- No borra nada y se puede ejecutar más de una vez.
-- =====================================================================

begin;

alter table empresas add column if not exists minimo_existencias integer not null default 3;
alter table empresas drop constraint if exists empresas_minimo_existencias_check;
alter table empresas add constraint empresas_minimo_existencias_check check (minimo_existencias between 0 and 999);
comment on column empresas.minimo_existencias is 'Avisar "por resurtir" cuando una talla tenga estas piezas libres o menos';

alter table inventario_items add column if not exists minimo integer;
alter table inventario_items drop constraint if exists inventario_items_minimo_check;
alter table inventario_items add constraint inventario_items_minimo_check check (minimo is null or minimo between 0 and 999);
comment on column inventario_items.minimo is 'Mínimo propio de este artículo (null = el de la tienda)';

commit;
