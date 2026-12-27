# CPEI

Punto de venta de uniformes escolares, multi-empresa. `backend/` (NestJS + TypeORM + PostgreSQL),
`frontend/` (React + Vite + Tailwind, solo en español) y `e2e/` (pruebas automatizadas).

## Pruebas automatizadas (e2e/)

- Solo **pantalla** y **backend por API**. Nada de pruebas de base de datos ni unitarias nuevas.
- Corren contra una base **desechable** en Docker (`cpei-e2e`, puerto 55432), un API de prueba en el 3999 y Vite en
  el 5181. **Nunca** apuntes pruebas a la base de `backend/.env` (tiene datos reales) ni leas ese archivo.
- Docs: `e2e/CONVENCIONES.md` (corto), `e2e/README.md`, `e2e/PLAN_DE_PRUEBAS.md`.

### Flujo al cambiar backend/ o frontend/

1. Al terminar un cambio, el hook `Stop` (`.claude/hooks/qa-foto.mjs --stop`) avisa si hay archivos sin pruebas revisadas.
2. Invoca el subagente **`qa-e2e`** con: las reglas del usuario **literales**, **solo los archivos que cambiaste en esta
   conversación** y qué cambiaste. Cada conversación atiende sus propios cambios: los de otra sesión no se envían ni
   se pregunta por ellos.
3. Si el cambio no tiene nada que probar (estilos, textos sin regla, comentarios, refactor), no llames al agente:
   `node .claude/hooks/qa-foto.mjs --revisado "<motivo>" <archivos…>`.
4. Si una prueba falla sin una regla que lo explique, es un **posible bug**: se reporta, no se cambia la prueba para que pase.
5. `/pruebas <reglas>` lanza el subagente a mano; `node .claude/hooks/qa-foto.mjs --pendientes` lista lo pendiente.
