# Backlog del Proyecto (Épicas e Historias)

Leyenda: `[ ]` Pendiente | `[/]` En Progreso | `[x]` Completado

---

## Épica 0: Infraestructura y Fundación (Fase 0)
- [x] **E0-01** (`role-architect`, `role-devops`): Inicializar monorepo `npm`/`pnpm` + `Turborepo` y TypeScript estricto.
- [x] **E0-02** (`role-devops`): Crear `docker-compose.yml` con PostgreSQL 16 y Valkey, más `.env.example`.
- [x] **E0-03** (`role-dba`): Crear `packages/db` con Drizzle ORM, tablas base (`schema.ts`) y configuración `drizzle-kit`.
- [x] **E0-04** (`role-architect`): Crear `packages/shared-types` con tipos de cartas, tablero, eventos Socket.IO y schemas Zod.

## Épica 1: Motor Autoritativo de Sequence (Fase 1 - MVP)
- [x] **E1-01** (`role-backend`): Definir layout oficial del tablero 10x10 y generador de mazo de 104 cartas.
- [x] **E1-02** (`role-backend`): Implementar validación de jugadas (carta normal, Jack 2 ojos, Jack 1 ojo, Dead Card).
- [x] **E1-03** (`role-backend`): Implementar detector de secuencias (5 en línea, esquinas `FREE`, máximo 1 ficha compartida, bloqueo de fichas).
- [x] **E1-04** (`role-qa-tester`): Suite completa de tests unitarios en `Vitest` (`QA-001` a `QA-013`).

## Épica 2: Usuarios, Amigos e Historial (Fase 1 - MVP)
- [x] **E2-01** (`role-backend`): Endpoints de Auth (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`) con Argon2id y cookies HTTP-only.
- [x] **E2-02** (`role-backend`): API de Amigos (buscar usuarios, enviar/aceptar/rechazar solicitud, listar amigos con presencia).
- [x] **E2-03** (`role-backend`, `role-dba`): Persistencia transaccional de partidas terminadas e historial W/L + `user_stats`.
- [/] **E2-04** (`role-qa-tester`): Tests unitarios de Auth pasando; pendientes tests de integración contra PostgreSQL.

## Épica 3: Servidor Real-Time 1v1 (Fase 1 - MVP)
- [x] **E3-01** (`role-backend`): Fastify + Socket.IO con autenticación de socket por cookie JWT y presencia online.
- [x] **E3-02** (`role-backend`): Flujo de invitación directa entre amigos, creación de sala y revancha (`match:rematch`).
- [x] **E3-03** (`role-backend`): Manejo de turnos, reconexión automática a partida activa y rendición (`match:forfeit`).

## Épica 4: Interfaz Web Next.js (Fase 1 - MVP)
- [x] **E4-01** (`role-frontend`, `role-ux-ui`): Pantallas de Login, Registro y Layout base.
- [x] **E4-02** (`role-frontend`, `role-ux-ui`): Dashboard/Lobby con lista de amigos en vivo, solicitudes y reto 1v1.
- [x] **E4-03** (`role-frontend`, `role-ux-ui`): Tablero 10x10 responsivo con resaltado de casillas válidas, mano de cartas y detección visual de Dead Cards.
- [x] **E4-04** (`role-frontend`): Pantalla de Historial de partidas W/L y modal de Fin de Partida con Revancha.
- [x] **E4-05** (`role-qa-tester`): Suite E2E en Playwright (`e2e/sequence-1v1.spec.ts`) simulando partida completa 1v1 entre 2 navegadores.


## Épica 5: Corrección Crítica del MVP & Rediseño Game UI/UX "Sequix"
- [x] **E5-01** (`role-ui-designer`, `role-ux-designer`): Separar `role-ux-ui` en `role-ui-designer` y `role-ux-designer`, actualizar `AGENTS.md` y crear `GAME_UI_DESIGN_SYSTEM.md` y `GAME_UX_SPEC.md`.
- [x] **E5-02** (`role-backend`, `role-qa-tester`): Corregir bug crítico HTTP 500 en `GET /friends` (`sql ... ANY(...)` -> `inArray`), validar UUID en endpoints de amigos, login case-insensitive, `activeMatchId` en `/auth/me` y eventos `friends:updated` / `presence:changed` + 3 tests de regresión en `friends.test.ts`.
- [x] **E5-03** (`role-frontend`, `role-ux-designer`): Corregir `apiFetch` (enviar `Content-Type: application/json` solo con body para Fastify v5), clase `ApiError`, solo redirigir a `/login` en 401 (no expulsar sesión en 500/red) y `reconnectSocket()` tras autenticar.
- [x] **E5-04** (`role-frontend`, `role-ui-designer`): Rediseño completo de Sequix en estilo mesa de salón (fieltro esmeralda, madera caoba, oro, `PlayingCard`, `PokerChip`, `SequixLogo`, `RulesModal`, hover+selección, overlay SVG dorado de secuencias y solicitudes enviadas visibles).


## Épica 6: Mejoras de Mesa y Ergonomía Móvil (`feat/board-ux-improvements`)
- [x] **E6-01** (`role-ui-designer`, `role-frontend`): Marcar la última carta jugada en el tablero con aro azul cielo y punto indicador para ambos jugadores.
- [x] **E6-02** (`role-ui-designer`, `role-frontend`): Redimensionar `PokerChip` (56% esquina inferior derecha) para que rango y palo de la carta sigan 100% visibles.
- [x] **E6-03** (`role-ux-designer`, `role-frontend`): Agrandar tablero (`660px` max / edge-to-edge en móvil) y forzar las 7 cartas de la mano en 1 sola fila (`grid-cols-7`), compatible con texto grande en iPhone.
- [x] **E6-04** (`role-ux-designer`, `role-frontend`): Deshabilitar pistas visuales del tablero por defecto (`BOARD_HINTS_ENABLED = false`) manteniendo intacta la lógica para reactivarla.
- [x] **E6-05** (`role-ux-designer`, `role-frontend`): Modo de edición `"Ordenar mano"` para intercambiar el orden de las cartas en mano.


## Épica 7: Rediseño Minimalist Blue & Partidas Retomables (`feat/blue-redesign-active-matches`)
- [x] **E7-01** (`role-dba`, `role-backend`): Añadir `state_json` en `matches` (migración `0001_modern_lifeguard.sql`), endpoint `GET /matches/active`, límite máximo de 5 partidas activas (eliminando las más viejas) y restauración automática al retomar.
- [x] **E7-02** (`role-ui-designer`, `role-ux-designer`, `role-frontend`): Aplicar rediseño Minimalist Blue aprobado en `apps/web` (`Space Grotesk` + `Plus Jakarta Sans`, paleta Azul Nocturno + Cielo + Índigo + Menta + Coral + Ámbar, Inicio con pestañas, Historial, Acceso limpio y reglas escritas de forma natural).
- [x] **E7-03** (`role-ux-designer`, `role-frontend`): Permitir cerrar el modal de victoria/derrota para inspeccionar el tablero final bloqueado en modo solo lectura.
