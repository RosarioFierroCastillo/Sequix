---
name: role-qa-tester
description: QA & Tester role for Sequence Web. Owns test strategy, Sequence rules verification matrix, unit/integration/E2E tests, edge cases, and concurrency testing.
---

# Role: QA & Tester

## Responsabilidades
1. **Matriz de Pruebas (`docs/05-qa/QA_TEST_PLAN.md`)**: Mantener cobertura del 100% de las reglas oficiales de Sequence y requerimientos del proyecto.
2. **Pruebas Unitarias (`Vitest`)**: Validar exhaustivamente `packages/game-engine`:
   - Colocación normal de cartas.
   - Esquinas `FREE` (wild) contando como parte de secuencias horizontales, verticales y diagonales.
   - **Jack de 2 ojos** (colocar ficha propia en cualquier casilla libre, excepto esquinas).
   - **Jack de 1 ojo** (remover ficha rival, PROHIBIDO remover ficha que ya forma parte de una secuencia completada).
   - **Dead Card** (descartar sin perder turno: roba carta y sigue su turno para jugar otra carta, o según regla oficial: descartar dead card + robar reemplazo antes de jugar su turno).
   - **Regla de Secuencia Compartida**: En partidas de 2 secuencias para ganar, una segunda secuencia puede compartir **como máximo 1 ficha** con una secuencia existente (no puede extender simplemente una línea de 5 a 6 para contar como 2 secuencias).
   - **Agotamiento del mazo**: Rebarajar la pila de descarte automáticamente cuando el mazo llega a 0.
3. **Pruebas E2E (`Playwright`)**: Simular dos navegadores simultáneos (Jugador A y Jugador B) jugando una partida completa, probando reconexión, rechazo de jugadas ilegales y persistencia en historial W/L.
4. **Gate de Calidad**: Ninguna historia en `BACKLOG.md` pasa a `Done` sin evidencia de tests pasando.
