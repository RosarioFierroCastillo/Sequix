# Requerimientos del Proyecto — Sequence Web

**Owner:** Product Owner (`role-product-owner`)  
**Última actualización:** 2026-12-01

---

## 1. Visión del Producto
Crear una aplicación web óptima, rápida y responsiva para jugar **Sequence** en tiempo real, construida **100% con tecnologías open-source**.
- **Objetivo Inmediato (MVP):** Permitir que el usuario y su amigo jueguen partidas diarias 1v1 de forma fluida, con cuentas de usuario, lista de amigos y registro histórico de victorias/derrotas.
- **Objetivo a Mediano/Largo Plazo:** Escalar hacia un juego público multijugador (2v2, 3 jugadores, matchmaking, ranking ELO, salas públicas/privadas).

---

## 2. Requerimientos Funcionales (FR)

### Módulo A: Usuarios y Autenticación
- **FR-001 (MVP):** Registro de usuario con `username` único, `email` único y contraseña (hasheada con Argon2id).
- **FR-002 (MVP):** Inicio y cierre de sesión con persistencia de sesión segura (HTTP-only cookies / JWT).
- **FR-003 (MVP):** Perfil básico del usuario mostrando avatar (iniciales/color o preset), fecha de registro y estadísticas globales (Partidas jugadas, Ganadas, Perdidas, % Win Rate).

### Módulo B: Sistema de Amigos
- **FR-004 (MVP):** Buscar usuarios por `username` exacto o parcial.
- **FR-005 (MVP):** Enviar solicitud de amistad a otro usuario (evitando duplicados y auto-solicitudes).
- **FR-006 (MVP):** Aceptar o rechazar solicitudes de amistad entrantes; cancelar solicitudes salientes; eliminar amigo.
- **FR-007 (MVP):** Ver lista de amigos con indicador de estado en línea (`online`, `in-game`, `offline`) en tiempo real.

### Módulo C: Salas y Matchmaking
- **FR-008 (MVP):** Invitar a un amigo en línea a una partida 1v1 directa (notificación en tiempo real con aceptar/rechazar).
- **FR-009 (MVP):** Crear sala privada con código/enlace compartible como alternativa rápida.
- **FR-010 (Fase 2):** Soporte para partidas de 3 jugadores (3 equipos de 1) y 4 jugadores (2v2 en equipos alternados).
- **FR-011 (Fase 3):** Matchmaking público (cola rápida 1v1 / 2v2) con sistema de ELO.

### Módulo D: Motor de Juego Sequence (Tiempo Real)
- **FR-012 (MVP):** Tablero oficial 10x10 con 4 esquinas `FREE` y 96 casillas de cartas (cada carta no-J aparece exactamente 2 veces en el tablero).
- **FR-013 (MVP):** Mazo de 104 cartas (2 barajas estándar de 52 cartas), barajado criptográficamente seguro en el servidor.
- **FR-014 (MVP):** Reparto inicial según número de jugadores (7 cartas en 1v1 / 2 jugadores) y robo automático al final del turno.
- **FR-015 (MVP):** Validación estricta en servidor de todas las jugadas:
  - Carta normal en una de sus 2 casillas libres.
  - Jack de 2 ojos (`J♦`, `J♣`) como comodín para colocar ficha en cualquier casilla libre (excepto esquinas).
  - Jack de 1 ojo (`J♠`, `J♥`) para remover una ficha del oponente (prohibido si pertenece a una secuencia completada).
  - Manejo de **Dead Card** (ambas casillas ocupadas): permite descartar 1 dead card por turno, robar reemplazo y continuar el turno.
- **FR-016 (MVP):** Detección automática de secuencias (5 fichas en línea horizontal, vertical o diagonal, incluyendo esquinas `FREE`), respetando la regla de compartir máximo 1 ficha con una secuencia previa.
- **FR-017 (MVP):** Condición de victoria: 2 secuencias para 1v1 (2 equipos) o 1 secuencia para 3 jugadores/equipos (Fase 2).
- **FR-018 (MVP):** Rebaraje automático de la pila de descarte si el mazo se agota durante la partida.
- **FR-019 (MVP):** Reconexión automática a la partida si un jugador recarga la página o pierde conexión brevemente, manteniendo estado exacto.
- **FR-020 (MVP):** Opción de rendirse (`Forfeit`) y botón de revancha (`Rematch`) al finalizar la partida.

### Módulo E: Historial y Estadísticas
- **FR-021 (MVP):** Guardar cada partida terminada en PostgreSQL (jugadores, ganador, motivo de fin: victoria por secuencias / rendición / abandono, duración, fecha).
- **FR-022 (MVP):** Pantalla de historial de partidas del usuario (W/L, oponente, fecha, secuencias logradas).
- **FR-023 (Fase 3):** Replay paso a paso de partidas usando `match_moves` y tabla de clasificación global (Leaderboard).

---

## 3. Requerimientos No Funcionales (NFR)
- **NFR-001 (Open Source):** 100% del stack (BD, backend, frontend, cache, testing, despliegue) debe ser software de código abierto.
- **NFR-002 (Seguridad / Anti-Cheat):** Arquitectura autoritativa en servidor. El cliente nunca recibe el mazo oculto ni las cartas en mano del oponente.
- **NFR-003 (Latencia):** Actualizaciones de jugada en tiempo real < 150ms en condiciones normales de red.
- **NFR-004 (Responsividad):** Jugable cómodamente en escritorio (1280px+) y móvil (360px+) sin scroll horizontal en el tablero.
- **NFR-005 (Escalabilidad):** Estado de sala desacoplable vía Valkey/Redis para soportar múltiples instancias del servidor de juego en Fase 3.
- **NFR-006 (Calidad):** Cobertura de tests unitarios >= 95% en `packages/game-engine` y tests E2E para el flujo crítico 1v1.
