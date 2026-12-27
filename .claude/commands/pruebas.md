---
description: Lanza el subagente qa-e2e para crear o ajustar las pruebas de los cambios de backend/frontend de esta conversación
argument-hint: <reglas de la característica>
---

Invoca el subagente `qa-e2e` (herramienta Agent, subagent_type "qa-e2e") para los cambios de backend/ y frontend/ que todavía no tienen pruebas revisadas.

1. Corre desde la raíz del repo `node .claude/hooks/qa-foto.mjs --pendientes` para obtener la lista de archivos.
2. Si dice "(sin pendientes)" y no hay reglas abajo, dilo y termina.
3. Quédate **solo con los archivos que cambiaste en esta conversación**. Los de otra sesión (otro chat o el usuario) los atiende esa sesión: no los envíes ni preguntes por ellos.
4. Si el cambio no tiene nada que probar (solo estilos, textos sin regla, comentarios o refactor), no llames al agente: corre `node .claude/hooks/qa-foto.mjs --revisado "<motivo>" <archivos…>` y di por qué.
5. Pásale al subagente:
   - **Reglas de la característica (literales):** $ARGUMENTS
     (si vienen vacías, que las infiera del diff y lo marque como "reglas inferidas")
   - **Archivos cambiados:** la lista del paso 3.
   - **Resumen del cambio:** lo que sepas de esta conversación; si los cambios se hicieron fuera de Claude, dilo.
6. Muestra al usuario su reporte: tabla de reglas → escenarios, resultado de la corrida, posibles bugs y pendientes.
