# CPEI · Frontend

Punto de venta para tienda de uniformes escolares, hecho con React + TypeScript.
Funciona en celular, tablet y PC.

## Requisitos

- Node.js 20.19 o superior (probado con Node 24)
- npm

## Comandos

```bash
npm install          # instalar dependencias (solo la primera vez)
cp .env.example .env.local   # y pon en VITE_API_URL la dirección del backend
npm run dev          # abrir en modo desarrollo → http://localhost:5173
npm run build        # revisar tipos y compilar a dist/
npm run preview      # ver la versión compilada
npm test             # pruebas de las reglas del negocio
npm run lint         # revisar el código
npm run format       # dar formato al código
```

### Verlo en el celular

`npm run dev` muestra una dirección "Network" (por ejemplo
`http://192.168.100.16:5173`). Ábrela en el celular conectado al **mismo Wi-Fi**.

## Estructura

```
src/
├── domain/       Reglas del negocio y tipos (sin React): saldos, abonos,
│                 entregas, taller, precios por talla, WhatsApp
├── data/         Datos de ejemplo y contactos de proveedores
├── auth/         Sesión (AuthProvider, useAuth), RutaProtegida y roles
├── services/     Cliente de la API (token, errores)
├── store/        Estado de la app: datos de la API, filtros compartidos y avisos
├── components/   Piezas reutilizables: menú, ventanas, filtros, tarjetas
├── features/     Una carpeta por sección
│   ├── auth/         Login, recuperar contraseña, cambio obligatorio e invitación
│   ├── admin/        Panel del super admin (empresas y gerentes)
│   ├── dashboard/    Métricas del gerente con filtro por vendedor
│   ├── usuarios/     Usuarios e invitaciones (gerente)
│   ├── catalogo/     Escuelas, prendas y artículos (gerente)
│   ├── pedidos/      Pedidos, abonos, entregas y nuevo pedido
│   ├── recibo/       Ticket y envío por WhatsApp
│   ├── proveedores/  Cuentas por pagar
│   └── inventario/   Existencias por talla
└── utils/        Formato de pesos, fechas y teléfonos
```

## Diseño adaptable

| Pantalla | Navegación | Listas |
| --- | --- | --- |
| Celular (< 768 px) | Pestañas abajo | 1 columna, ventanas que suben desde abajo |
| Tablet (≥ 768 px) | Barra lateral con iconos | 2 columnas, ventanas centradas |
| PC (≥ 1024 px) | Menú lateral completo | 2–3 columnas |

## Reglas principales

- El inventario se descuenta **cuando el cliente se lleva las prendas** (al liquidar o con "Entregar prendas").
- Al liquidar se pregunta si el cliente se lleva lo que hay en tienda.
- Si no hay existencia, el pedido se toma igual y queda **"Por surtir · en taller"**; al llegar, entra al inventario apartado para ese pedido.
- Cada talla tiene su precio (sube conforme sube la talla).
- El recibo se envía por WhatsApp con el enlace oficial `https://wa.me/52…`.

## Datos y sesión

Todo se lee y se guarda en el backend (`VITE_API_URL`); en el navegador solo
queda el token de sesión. Al entrar, cada rol va a su pantalla:

| Rol | Entra a | Ve |
| --- | --- | --- |
| Super admin | `/admin` | Empresas y gerentes (no ve la operación) |
| Gerente | `/dashboard` | Todo lo de su tienda + Dashboard, Usuarios y Catálogo |
| Vendedor | `/pedidos` | Pedidos, recibos, proveedores, inventario y compras de su tienda |

Después del login, gerente y vendedor eligen **en qué escuela van a trabajar**
(buscador, recientes y la lista completa). Pedidos, Recibo, Inventario, Compras
y los artículos del Catálogo muestran solo esa escuela; Proveedores es de toda
la empresa y el Dashboard deja ver esa escuela o todas. La escuela se cambia
tocando su nombre en el encabezado y se recuerda por usuario en el dispositivo.
Si la empresa tiene una sola escuela, se elige sola.

Con una contraseña temporal (usuario nuevo o restablecida) solo se puede ir a
**Cambiar contraseña** hasta elegir una nueva. Los datos de ejemplo de
`src/data/ejemplo.ts` quedan solo para las pruebas.
