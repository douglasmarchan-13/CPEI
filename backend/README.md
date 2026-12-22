# CPEI · Backend

API del punto de venta para la tienda de uniformes escolares, hecha con
**NestJS + TypeScript** y **PostgreSQL** (pensada para **Supabase**).

Es **multiempresa**: cada tabla lleva `empresa_id` y la API filtra todo por la
empresa del usuario que inició sesión. Aplica las mismas reglas del negocio que
el frontend (`frontend/src/domain/`): saldos, abonos, entregas, taller, precios
por talla, kárdex de inventario, cuentas por pagar y compras.

## Requisitos

- Node.js 20.19 o superior (probado con Node 24)
- Una base de datos PostgreSQL 15+ (Supabase o local)

## 1. Crear la base de datos en Supabase

1. En tu proyecto de Supabase abre **SQL Editor → New query**.
2. Pega y ejecuta [`database/schema.sql`](database/schema.sql): crea las tablas,
   índices, reglas y la función de folios.
   > ⚠️ Borra y vuelve a crear las tablas. Úsalo solo al instalar.
3. Pega y ejecuta [`database/seed.sql`](database/seed.sql): carga la empresa de
   prueba con los mismos datos de ejemplo que trae el frontend. Las fechas se
   calculan a partir de hoy, así que siempre hay cuentas vencidas, por vencer y
   abonos recientes. Se puede volver a ejecutar para reiniciar la empresa de prueba.

Usuarios de prueba (cámbiales la contraseña fuera de pruebas):

| Correo | Contraseña | Rol |
| --- | --- | --- |
| `superadmin@cpei.test` | `Cpei2026!` | super admin (sin empresa) |
| `gerente@cpei.test` | `Cpei2026!` | gerente |
| `vendedor@cpei.test` | `Cpei2026!` | vendedor |

### Empresa demo para presentaciones

[`database/demo.sql`](database/demo.sql) carga **Uniformes Escolares Colibrí**: tres
meses de operación sana (49 pedidos con abonos, entregas y taller, compras, cuentas
por pagar, cortes de caja por turno y bitácora), con fechas relativas a hoy y un
turno abierto. Repite las reglas de la API en orden cronológico y revisa al final
que existencias, saldos y cortes cuadren; si algo no cuadra, no guarda nada.
Se puede volver a ejecutar (reinicia solo la empresa demo). Contraseña de todos: `Demo2026!`

| Correo | Rol |
| --- | --- |
| `admin@cpei-demo.test` | super admin |
| `laura.mendez@uniformescolibri.test` | gerente |
| `carlos.ruiz@uniformescolibri.test` | vendedor (matutino) |
| `daniela.soto@uniformescolibri.test` | vendedor (vespertino) |

`schema.sql` también crea un super admin para producción
(`superadmin@cpei.local` / `Temporal-CambiaMe-2026`, que debe cambiarla al entrar).
**Cambia ese correo y esa contraseña en el script antes de ejecutarlo.**

### Actualizar una base que ya tiene datos

Si tu base se creó con la versión anterior (roles `admin` / `vendedor`), no
vuelvas a correr `schema.sql`: ejecuta
[`database/migraciones/001_roles_y_accesos.sql`](database/migraciones/001_roles_y_accesos.sql).
No borra nada: convierte `admin` en `gerente`, agrega las columnas y tablas
nuevas (`invitaciones`, `password_resets`) y crea el super admin. Se puede
ejecutar más de una vez. Ejecútala **junto con** el despliegue de esta versión
de la API (la anterior todavía usa el rol `admin`).

Las siguientes migraciones se aplican en orden, cada una antes (o junto con) el
despliegue de la API que la usa. Ninguna borra datos y todas se pueden repetir:

| Migración | Qué agrega |
| --- | --- |
| `002_correo.sql` | Recuperación de contraseña por correo |
| `003_invitaciones_multiempresa.sql` | Invitaciones a correos de otra empresa |
| `004_clientes.sql` | Clientes (quien encarga los pedidos) |
| `005_cortes_caja.sql` | Corte de caja por turno |
| `006_anulaciones.sql` | Anular abonos y cancelar pedidos (sin borrar) |
| `007_pagos_proveedor.sql` | Pagos parciales a proveedores (las cuentas ya pagadas reciben un pago por el total) |
| `008_minimos_inventario.sql` | Mínimo de piezas libres para el aviso "por resurtir": uno de la tienda (3 por omisión) y, opcional, uno por artículo |
| `009_bitacora.sql` | Bitácora de auditoría: quién cambió qué y cuándo (solo se agrega; sin contraseñas) |
| `010_whatsapp_gerente.sql` | WhatsApp del gerente en los datos de la tienda: ahí se manda el corte de caja |

**Seguridad en Supabase:** el esquema activa RLS en todas las tablas sin
políticas y les quita los permisos a `anon` y `authenticated`. Así nadie puede
leer ni escribir datos con la llave pública de Supabase; todo pasa por esta API,
que se conecta con el usuario `postgres`.

## 2. Configurar y arrancar la API

```bash
cd backend
npm install
cp .env.example .env     # y llena DATABASE_URL y JWT_SECRET
npm run dev              # modo desarrollo → http://localhost:3000/api
```

En Supabase, la cadena de conexión está en **Project Settings → Database →
Connection string**. Usa la de **Session pooler** (puerto 5432) o la conexión
directa, y pon `DATABASE_SSL=true`.

### Correos (invitaciones y recuperación de contraseña)

La API envía correos con [Brevo](https://www.brevo.com):

- invitaciones del gerente (**Usuarios → Invitar**) y del super admin al crear una empresa o agregar un gerente con **Por correo**;
- **¿Olvidaste tu contraseña?**: un enlace de un solo uso que vence en 60 minutos.

En Brevo crea una API key (**SMTP & API → API Keys**), verifica el remitente (**Senders**) y llena en `.env`:

```
APP_URL=http://localhost:5173          # a dónde apuntan los enlaces
BREVO_API_KEY=xkeysib-xxxxxxxx
CORREO_REMITENTE=CPEI <no-responder@tudominio.com>
```

El remitente debe estar verificado en Brevo o el envío se rechaza.
Sin `BREVO_API_KEY` no se envía nada: el enlace se escribe en la consola de la API y la pantalla permite copiarlo.

Para una base existente ejecuta [`database/migraciones/002_correo.sql`](database/migraciones/002_correo.sql).

Documentación interactiva (Swagger): **http://localhost:3000/api/docs**.
Solo se publica fuera de producción: con `NODE_ENV=production` (como en
[`render.yaml`](../render.yaml)) la ruta no existe, salvo que pongas `API_DOCS=true`.

### Seguridad en producción

- `helmet` agrega las cabeceras de seguridad (HSTS, `nosniff`, sin `X-Powered-By`…).
- Con `NODE_ENV=production` la API confía en **un** proxy (el de Render) para saber
  la IP real de cada usuario. Así el límite de intentos de login (10 por minuto) y el
  general (600 por minuto) se cuentan por persona y no se reparten entre todos.
  Si cambias de proveedor, ajústalo con `TRUST_PROXY` (número de proxies, `0` = ninguno).
- El chequeo de salud de Render usa `/api/salud`, que también comprueba la base de datos.

### Probar con un Postgres local (sin Supabase)

```bash
docker run -d --name cpei-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=cpei -p 5432:5432 postgres:17-alpine
docker exec -i cpei-pg psql -U postgres -d cpei < database/schema.sql
docker exec -i cpei-pg psql -U postgres -d cpei < database/seed.sql
```

## Comandos

```bash
npm run dev          # desarrollo con recarga automática
npm run build        # compilar a dist/
npm run start:prod   # correr lo compilado
npm test             # pruebas de las reglas del negocio
npm run typecheck    # revisar tipos
npm run format       # dar formato al código
npm run test:e2e     # pruebas de punta a punta contra una API real (ver abajo)
```

### Pruebas de punta a punta

[`e2e/`](e2e/) prueba la API completa: **aislamiento entre empresas** (una tienda nunca
ve ni cambia datos de otra), permisos por rol, anulaciones y caja, pagos a proveedores, edición del catálogo, datos de la tienda, aviso de poco inventario, bitácora de auditoría,
proveedores. Necesita una base de **prueba** con `schema.sql` + `seed.sql` y la API
corriendo. **Nunca contra la base de producción**: crea, cancela y cierra cajas.

```bash
docker run -d --name cpei-prueba -e POSTGRES_PASSWORD=prueba -p 55432:5432 postgres:16-alpine
docker exec -i cpei-prueba psql -U postgres < database/schema.sql
docker exec -i cpei-prueba psql -U postgres < database/seed.sql
npm run build
DATABASE_URL=postgresql://postgres:prueba@localhost:55432/postgres PORT=3999 \
  JWT_SECRET=un-secreto-local-de-mas-de-32-caracteres node dist/main &
npm run test:e2e
docker rm -f cpei-prueba
```

### Revisión automática (CI)

En cada push a `main` y en cada pull request, GitHub Actions
([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) revisa:

- **Frontend:** formato, lint, tipos, pruebas y que compile.
- **Backend:** formato, tipos, pruebas y que compile.
- **Base de datos y API:** que `schema.sql`, `seed.sql` y todas las migraciones se
  apliquen (las migraciones dos veces), arranca la API en modo producción, comprueba
  que no publique Swagger y corre las pruebas de punta a punta. Usa un Postgres
  desechable que solo existe durante la revisión.

Si algo sale en rojo, no despliegues esa versión.

## Sesión

`POST /api/auth/login` con `{ "email", "password" }` devuelve un `token`. Todas
las demás rutas (salvo `/api/salud`) piden el encabezado:

```
Authorization: Bearer <token>
```

Roles:

- **super_admin**: no pertenece a ninguna empresa. Solo usa `/api/admin/*`:
  crea empresas con su gerente inicial, agrega gerentes, les restablece la
  contraseña y activa/desactiva empresas. **No puede entrar a la operación**
  (pedidos, inventario, etc.).
- **gerente**: todo lo de su empresa, más usuarios e invitaciones, dashboard de
  métricas por vendedor, datos de la tienda, catálogo, alta y precios de
  inventario, y cancelar compras.
- **vendedor**: pedidos, abonos, entregas, taller, recibos, ajustes de
  inventario, proveedores, cuentas por pagar y compras. Ve **todos** los pedidos
  y clientes de su empresa (se comparten); lo que registra queda a su nombre
  (`usuario_id`), y eso es lo que mide el dashboard.

Cómo se aplica (`modules/auth/auth.guard.ts`, global):

- Una ruta sin `@Roles()` es de **gerente y vendedor**; el super admin solo
  entra a las rutas que lo nombran.
- En cada petición se revisa en la base que el usuario y su empresa sigan
  activos, y que el token sea posterior al último cambio de contraseña
  (`password_actualizado_en`): restablecer una contraseña **cierra sus sesiones**.
- Con contraseña temporal (`debe_cambiar_password`) solo puede usar
  `/auth/yo` y `/auth/cambiar-password`; lo demás responde 403 con
  `code: "CAMBIO_PASSWORD_PENDIENTE"`.
- Todas las consultas filtran por la empresa del token; un id de otra empresa
  responde 404.

Contraseñas:

- No hay "olvidé mi contraseña" por correo. El **gerente** la restablece
  (`POST /usuarios/:id/restablecer-password`, escrita o generada) y el
  **super admin** hace lo mismo con los gerentes. Queda en la bitácora
  `password_resets` (sin la contraseña).
- Los usuarios que crea un gerente o el super admin reciben una contraseña
  temporal y deben cambiarla al entrar.
- **Invitaciones**: el gerente crea un enlace (`/invitacion/<token>`, vence en
  7 días) para copiar o mandar por WhatsApp. En la base solo se guarda el hash
  SHA-256 del token. Quien lo abre ve su correo y rol (bloqueados), elige nombre
  y contraseña, y queda con la sesión iniciada. Hoy no se envían correos.

## Rutas principales

Todas empiezan con `/api`. Los identificadores son los mismos que usa el
frontend: pedidos `P-1041`, recibos `R-1202`, escuelas `bj`, inventario `I01`,
compras `C-0001` y cuentas `CP-0001`.

| Método | Ruta | Para qué |
| --- | --- | --- |
| POST | `/auth/login` | Iniciar sesión |
| GET | `/auth/yo` | Usuario y empresa de la sesión (empresa `null` para el super admin) |
| POST | `/auth/cambiar-password` | Cambiar la contraseña propia; devuelve un token nuevo |
| GET | `/dashboard?desde=&hasta=&vendedor_id=&escuela=` | Métricas del gerente; con `vendedor_id`, solo ese vendedor; con `escuela` (clave), solo esa escuela |
| POST | `/usuarios/:id/restablecer-password` | El gerente pone una contraseña nueva (escrita o generada) |
| GET/POST/DELETE | `/invitaciones`, `/invitaciones/:id` | Invitaciones de la empresa (gerente) |
| GET/POST | `/invitaciones/enlace/:token`, `…/aceptar` | Públicas: ver y aceptar una invitación |
| GET/POST/PATCH | `/admin/empresas`, `/admin/empresas/:id` | Super admin: empresas con su gerente inicial |
| POST | `/admin/empresas/:id/gerentes` | Super admin: otro gerente |
| POST/PATCH | `/admin/usuarios/:id/restablecer-password`, `/admin/usuarios/:id` | Super admin: contraseña / activar un gerente |
| GET | `/datos?escuela=` | **Datos con la forma de `Datos` del frontend**; con `escuela` (clave), pedidos, inventario, movimientos y compras solo de esa escuela |
| GET/PATCH | `/empresa` | Datos de la tienda (ticket y WhatsApp) |
| GET/POST/PATCH | `/usuarios` | Usuarios de la empresa (gerente) |
| GET/POST/PATCH | `/escuelas`, `/prendas` | Catálogo |
| GET | `/inventario?escuela=bj` | Existencias, precios, apartadas, en taller y disponibles por talla |
| POST/PATCH | `/inventario`, `/inventario/:clave` | Alta de prenda, precio, costo, baja |
| POST | `/inventario/:clave/ajustes` | Ajuste por conteo físico (con motivo) |
| GET | `/inventario/movimientos`, `/inventario/:clave/movimientos` | Kárdex |
| GET | `/pedidos?escuela=&estado=&buscar=&pendientes=` | Pedidos con resumen |
| POST | `/pedidos/planear` | Vista previa: precio por talla y piezas a taller |
| POST | `/pedidos` | Nuevo pedido (con anticipo opcional) |
| POST | `/pedidos/:folio/abonos` | Abono (si liquida, puede entregar lo que hay) |
| POST | `/pedidos/:folio/entregas` | Entregar prendas listas |
| DELETE | `/pedidos/:folio/entregas/:entrega` | Deshacer una entrega |
| POST | `/pedidos/:folio/taller` | Llegaron piezas del taller |
| PATCH | `/pedidos/:folio/telefono` | Cambiar el WhatsApp |
| POST | `/pedidos/:folio/abonos/:recibo/anular` | Anular un abono con motivo (se devuelve el dinero) |
| POST | `/pedidos/:folio/cancelar` | Cancelar el pedido con motivo: anula sus abonos y libera lo apartado |
| GET | `/recibos`, `/recibos/:folio` | Recibos; el detalle trae el mensaje y el enlace `wa.me` |
| GET | `/proveedores` | Catálogo de proveedores con saldo pendiente |
| POST/PATCH | `/proveedores`, `/proveedores/:id` | Alta y edición con datos de pago (gerente). La CLABE se valida con su dígito de control |
| GET/POST/PATCH | `/cuentas`, `/cuentas/:folio` | Cuentas por pagar (`?estado=pendientes\|pagadas\|vencidas\|por-vencer`) |
| PATCH | `/cuentas/:folio/pago` | Marcar pagada / pendiente |
| GET/POST | `/compras`, `/compras/:folio` | Compras de mercancía (entran al inventario y generan su cuenta) |
| POST | `/compras/:folio/cancelar` | Cancelar compra (gerente) |
| GET | `/salud` | La API y la base responden |

Las fechas se reciben en ISO (`2026-11-27T16:00:00Z`) o solo como día
(`2026-11-27`, como un `<input type="date">`), que se toma a las 10:00 hora de
la empresa, igual que en el frontend.

## Reglas que cuida el servidor

- La existencia **solo** cambia a través del kárdex (entrada, ajuste, salida,
  devolución) y nunca queda negativa.
- Cada operación corre en una transacción. El pedido y las existencias que toca
  quedan bloqueados mientras tanto, así dos personas no pueden abonar de más ni
  apartar las mismas piezas al mismo tiempo.
- Los folios son consecutivos por empresa y nunca se repiten (tabla `contadores`).
- No se puede abonar más del saldo ni cancelar una compra si parte de su
  mercancía ya se entregó.
- Los datos bancarios de un proveedor (RFC, banco, CLABE, crédito) solo los cambia
  el gerente. Al capturar una cuenta o una compra solo se puede dar contacto,
  teléfono y ciudad de un proveedor **nuevo**; nunca se sobrescribe lo que ya está
  en el catálogo.
- Los abonos y pedidos no se borran: se **anulan** o **cancelan** con fecha,
  usuario y motivo. Un abono anulado deja de contar para el saldo, el dashboard
  y la caja; un pedido cancelado deja de apartar inventario y de contar como venta.
  Para cancelar un pedido primero hay que deshacer sus entregas.
- Un vendedor solo anula o cancela lo del turno de caja abierto. Lo que ya está
  en un corte cerrado lo corrige el gerente, y el corte del turno en curso lo
  resta como devolución (el corte cerrado no cambia).
- Abonos, anulaciones y cierres de caja comparten un candado por empresa: nada
  queda a medias entre dos cortes.

## Estructura

```
database/
├── schema.sql     Tablas, índices, reglas y seguridad (Supabase) + super admin inicial
├── seed.sql       Empresa de prueba con los datos de ejemplo
└── migraciones/   Cambios para bases que ya tienen datos
src/
├── common/        Constantes del negocio, fechas por zona horaria, sesión
├── database/      Entidades de TypeORM y folios
└── modules/
    ├── auth/         Login, token, permisos por rol y contraseñas
    ├── admin/        Panel del super admin (empresas y gerentes)
    ├── empresa/      Datos de la tienda y usuarios
    ├── invitaciones/ Invitaciones por enlace
    ├── dashboard/    Métricas del gerente por vendedor
    ├── catalogo/     Escuelas y prendas
    ├── inventario/   Existencias y kárdex
    ├── pedidos/      Pedidos, abonos, entregas, taller, recibos y WhatsApp
    ├── proveedores/  Proveedores y cuentas por pagar
    ├── compras/      Compras de mercancía
    └── datos/        Foto completa para el frontend y salud
```

## Cómo lo usa el frontend

El frontend trabaja siempre en **una escuela activa** (se elige al entrar y se
cambia desde el encabezado). Carga `GET /api/datos?escuela=<clave>`, que
devuelve la forma de `Datos` (`version`, `nextFolio`, `pedidos`,
`proveedores`, `inventario`, `movimientos`, `compras`) más `catalogo` con la
tienda, escuelas (con `pedidosConSaldo` de cada una) y prendas de la empresa.
Pedidos, inventario, movimientos y compras vienen solo de esa escuela
(`escuela=` vacío: ninguno); proveedores, catálogo y folios, de toda la
empresa. Sin el parámetro devuelve todo. Cada operación (abonar, entregar,
comprar…) se manda a su ruta y después se vuelve a pedir `/datos`.
