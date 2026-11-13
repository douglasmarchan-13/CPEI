# CPEI · Backend

Pendiente. Aquí vivirá la API que guardará los datos en un servidor, para que
varios dispositivos (celular, tablet, PC) compartan la misma información.

## Cómo se conectará con el frontend

El frontend ya está preparado para este cambio:

- **Reglas del negocio** (saldos, abonos, entregas, taller, precios por talla):
  `frontend/src/domain/`. No dependen de React, así que se pueden reutilizar o
  portar al servidor.
- **Tipos de datos** (`Pedido`, `Abono`, `CuentaPorPagar`, `ItemInventario`…):
  `frontend/src/domain/tipos.ts`.
- **Capa de datos**: `frontend/src/services/almacen.ts`. Hoy guarda en el
  navegador (`localStorage`); para usar el backend se crea otra implementación
  de `Almacen` que llame a la API (`VITE_API_URL`) y se cambia en
  `almacenActual`. Las pantallas no cambian.
