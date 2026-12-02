# Especificación de Experiencia de Jugador (Game UX Spec) — Sequix

**Owner:** Game UX Designer (`role-ux-designer`)  
**Última actualización:** 2026-12-01

---

## 1. Flujos de Jugador Sin Fricción

### A. Acceso y Recuperación de Sesión (`/login`, `/register`)
- Escenario de mesa de bienvenida con cartas decorativas.
- Limpieza de socket previa al iniciar sesión (`disconnectSocket()`) y reconexión inmediata tras autenticar (`reconnectSocket()`) para garantizar que el handshake Socket.IO use la cookie fresca.
- **Regla de Oro de Sesión:** Nunca expulsar al usuario al `/login` por errores `500`, `400` o fallos temporales de red. Solo redirigir a `/login` ante `401 Unauthorized`. Cualquier otro fallo muestra un aviso claro en pantalla con botón **"Reintentar"**.

### B. Salón de Juego / Lobby (`/`)
1. **Partida en Curso:** Si `user.activeMatchId` está presente, mostrar un banner dorado prioritario **"Tienes una partida en curso → Volver a la mesa"**.
2. **Retos en Vivo:** Banner destacado al recibir una invitación 1v1 con botones táctiles **"Aceptar Duelo"** y **"Rechazar"**.
3. **Gestión Completa de Amigos:**
   - **Amigos:** Presencia en vivo (`En línea`, `En partida`, `Desconectado`) actualizada automáticamente por eventos `friends:updated` y `presence:changed`, más botón directo **"Jugar 1v1"**.
   - **Solicitudes Recibidas:** Aceptar / Rechazar.
   - **Solicitudes Enviadas:** Lista visible con estado `"Pendiente"` y opción **"Cancelar"** para evitar confusión al enviar una solicitud.
   - **Buscador de Jugadores:** Muestra claramente si un jugador encontrado ya es amigo o ya tiene solicitud pendiente.

### C. Mesa de Juego 10x10 (`/match/[id]`)
- **Protagonismo del Tablero:** El tablero 10x10 ocupa el centro sin scroll horizontal ni en móvil ni en escritorio.
- **Previsualización Dual (Hover + Selección):**
  - En escritorio: pasar el mouse sobre una carta de la mano resalta al instante sus casillas válidas en el tablero.
  - Al hacer clic/tap: la carta queda seleccionada (se eleva) y mantiene sus casillas iluminadas para confirmar el tiro con 1 toque.
- **Ayuda Contextual en Tiempo Real:** Debajo o encima de la mano se muestra qué hace la carta seleccionada (ej. *"Jack de 2 ojos: coloca una ficha en cualquier casilla libre"* o *"Jack de 1 ojo: remueve una ficha rival que no esté bloqueada"*).
- **Descarte de Carta Muerta:** Badge visible + botón directo `"Descartar"` cuando ambas copias en el tablero están ocupadas.
- **Mazo y Descarte Visibles:** Contador de cartas restantes en el mazo y vista previa de la última carta descartada (`discardPileTop`).
- **Guía Rápida (`RulesModal`):** Accesible en 1 clic desde la mesa y el salón para consultar reglas sin salir de la partida.

### D. Crónica de Partidas (`/history`)
- Registro limpio de victorias, derrotas y empates con rival, secuencias logradas y fecha, manteniendo el mismo manejo seguro de errores (sin redirección falsa ante errores de red).
