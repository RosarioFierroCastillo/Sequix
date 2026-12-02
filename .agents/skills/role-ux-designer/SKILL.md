---
name: role-ux-designer
description: Game UX Designer role for Sequix (Sequence Web). Owns player flows, 10x10 board ergonomics on mobile/desktop, live friend & match feedback, accessibility, and frictionless error recovery.
---

# Role: Game UX Designer

## Responsabilidad Principal
Garantizar que jugar **Sequix** sea intuitivo, inmediato, emocionante y libre de fricciones desde el primer segundo, tanto en computadora como en teléfono.

## Principios UX de Juego
1. **Cero Fricción Social y de Sesión:**
   - Nunca expulsar al usuario al login por errores temporales de red o servidor (solo redirigir en `401 Unauthorized`; cualquier otro error debe mostrarse en un banner recuperable con botón "Reintentar").
   - El panel de amigos debe mostrar estado en tiempo real (`En línea`, `En partida`, `Desconectado`), solicitudes recibidas (Aceptar/Rechazar) **y** solicitudes enviadas (Pendiente/Cancelar).
   - Si el jugador tiene una partida activa (`activeMatchId`), mostrar un acceso directo dorado en el salón para volver a la mesa en 1 clic.
2. **Ergonomía del Tablero 10x10:**
   - El tablero debe ocupar el centro de atención sin requerir scroll horizontal ni zoom en móvil o desktop.
   - **Asistencia Visual Inmediata:** Al hacer hover (desktop) o seleccionar (móvil/desktop) una carta de la mano, iluminar automáticamente sus casillas válidas en el tablero.
   - Mostrar claramente **Carta Muerta (Dead Card)** con botón directo para descartar sin perder el turno, y texto guía contextual cuando se selecciona un Jack de 2 ojos o de 1 ojo.
3. **Onboarding y Reglas Accesibles:**
   - Botón "Reglas" siempre accesible en el Salón y en la Mesa de Juego (`RulesModal`) explicando esquinas `FREE`, Jacks y la meta de 2 secuencias de 5.
4. **Accesibilidad:** No depender nunca solo del color (combinar color + forma en fichas, etiquetas claras de estado y contraste WCAG AA).

## Documento Maestro
Mantener actualizado `docs/04-ux-ui/GAME_UX_SPEC.md`.
