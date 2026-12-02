# Plan de Pruebas y Matriz QA — Sequence Web

**Owner:** QA & Tester (`role-qa-tester`)  
**Última actualización:** 2026-12-01

---

## 1. Pirámide de Pruebas
1. **Unitarias (`Vitest`) — `packages/game-engine`:** Cobertura >= 95%. Ejecución < 2 segundos.
2. **Integración (`Vitest` + PostgreSQL test DB):** Auth, solicitudes de amistad (duplicados, aceptar/rechazar), persistencia transaccional de historial W/L.
3. **E2E Multijugador (`Playwright`):** Dos contextos de navegador independientes (Jugador A y Jugador B) conectados por WebSocket real.

---

## 2. Matriz Crítica de Casos de Prueba (Reglas de Sequence)

| ID | Escenario | Resultado Esperado |
| :--- | :--- | :--- |
| `QA-001` | Tablero oficial 10x10 | Exactamente 4 esquinas `FREE` y 48 cartas únicas x 2 apariciones = 96 casillas de carta. |
| `QA-002` | Colocar carta normal en casilla válida | Coloca ficha del jugador, descarta carta, roba 1 carta, pasa turno. |
| `QA-003` | Intentar colocar carta que NO está en mano | Servidor rechaza jugada con error `INVALID_CARD`. |
| `QA-004` | Intentar colocar en casilla ya ocupada | Servidor rechaza jugada con error `CELL_OCCUPIED`. |
| `QA-005` | Jack de 2 ojos (`J♦`/`J♣`) en casilla libre | Coloca ficha propia en cualquier casilla libre (rechaza esquinas `FREE`). |
| `QA-006` | Jack de 1 ojo (`J♠`/`J♥`) sobre ficha rival libre | Remueve ficha rival y deja la casilla vacía. |
| `QA-007` | Jack de 1 ojo sobre ficha de secuencia completada | Servidor rechaza con `CANNOT_REMOVE_LOCKED_CHIP`. |
| `QA-008` | Jack de 1 ojo sobre ficha propia | Servidor rechaza con `INVALID_TARGET`. |
| `QA-009` | Secuencia usando esquina `FREE` | 4 fichas propias + 1 esquina `FREE` en línea = 1 secuencia válida. |
| `QA-010` | Extender línea de 5 a 6 fichas en misma dirección | Sigue contando como **1 sola secuencia** (no 2). |
| `QA-011` | Segunda secuencia compartiendo 1 ficha en cruce | 2 secuencias válidas -> **Victoria en 1v1**. |
| `QA-012` | Descarte de Dead Card | Solo permitido si ambas casillas están ocupadas; roba 1 carta y **conserva su turno** (máx 1 por turno). |
| `QA-013` | Agotamiento del mazo | Pila de descarte se rebaraja automáticamente y el juego continúa sin error. |
| `QA-014` | Reconexión durante partida | Jugador recarga página, recupera su mano y tablero exacto sin ver mano del rival. |
| `QA-015` | Solicitud de amistad cruzada | Si A ya envió a B, B no puede crear otro registro duplicado. |
