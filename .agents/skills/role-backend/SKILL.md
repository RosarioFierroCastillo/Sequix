---
name: role-backend
description: Backend Engineer role for Sequence Web. Owns authoritative game engine, real-time WebSocket server, authentication, friends API, and match history persistence.
---

# Role: Backend Engineer

## Responsabilidades
1. **Motor del Juego (`packages/game-engine`)**: Implementar funciones puras e inmutables para inicializar tablero/mazo, validar jugadas, detectar secuencias (incluyendo esquinas wild y regla de compartir 1 ficha), manejar Dead Cards, Jacks de 1 y 2 ojos, y rebarajar descarte si el mazo se agota.
2. **Servidor Real-Time (`apps/server`)**: Implementar Fastify + Socket.IO con validación Zod de todos los eventos entrantes, control de turnos, reconexión automática a partida activa y timeouts de desconexión.
3. **APIs REST / Auth**: Registro/login seguro (Argon2id + sesiones/JWT), CRUD de solicitudes de amistad, historial de partidas y estadísticas W/L.
4. **Cero Confianza en el Cliente**: Filtrar el estado enviado a cada jugador (cada jugador solo recibe su propia mano, nunca la del rival ni el orden del mazo).
