# Roadmap del Proyecto — Sequence Web

## Fase 0: Fundación Técnica (Semana 1)
- Monorepo `pnpm` + `Turborepo`.
- `docker-compose.yml` (PostgreSQL 16 + Valkey).
- Paquete `packages/db` con Drizzle ORM y migraciones iniciales.
- Paquete `packages/shared-types` con contratos Zod.

## Fase 1: MVP — Jugar Diario con un Amigo (Semanas 2-3)
**Meta:** Tú y tu amigo pueden registrarse, agregarse como amigos, invitarse a una partida 1v1 en tiempo real, jugar con todas las reglas oficiales de Sequence y ver su historial W/L.
- Motor `packages/game-engine` + 100% tests de reglas (`Vitest`).
- Auth (Registro/Login con Argon2id + cookies seguras).
- Sistema de Amigos (buscar, enviar/aceptar/rechazar solicitud, estado online).
- Servidor Socket.IO autoritativo + reconexión.
- UI Next.js: Lobby, Mesa 10x10 responsiva, Fin de partida con Revancha e Historial W/L.
- Pruebas E2E con Playwright (2 navegadores jugando 1v1).

## Fase 2: Modos Multijugador y Pulido (Semana 4)
**Meta:** Soportar partidas de 3 jugadores y 2v2 por equipos.
- Soporte de 3 equipos (1 secuencia para ganar) y 2v2 (4 jugadores alternados, 2 secuencias).
- Chat rápido / emojis predefinidos en mesa y efectos de sonido opcionales.
- Salas privadas con link directo.

## Fase 3: Lanzamiento Público y Escalamiento (Semana 5+)
**Meta:** Abrir el juego al público general de forma segura y escalable.
- Matchmaking público (cola 1v1 y 2v2) + Sistema ELO.
- Leaderboard global y perfil público.
- Replay de partidas usando `match_moves`.
- Escalado horizontal de Socket.IO con Valkey adapter, rate limiting estricto y CI/CD en producción.
