# Especificación UX/UI — Sequence Web

**Owner:** UX/UI Designer (`role-ux-ui`)  
**Última actualización:** 2026-12-01

---

## 1. Principios de Diseño para Sequence
- **Mesa de juego limpia y sin distracciones:** El tablero 10x10 debe ocupar el protagonismo visual (al menos 70% del viewport en juego).
- **Legibilidad instantánea:** En un tablero de 100 cartas, encontrar una carta rápido es clave. Al seleccionar o hacer hover en una carta de tu mano, **las 2 casillas correspondientes en el tablero deben iluminarse con un pulso/borde claro**.
- **Accesibilidad (Daltónicos):** Las fichas no solo se diferencian por color (Azul vs Verde/Rojo), sino también por un **icono o anillo interior distinto** (ej. círculo sólido vs anillo/estrella), y las fichas que ya pertenecen a una **secuencia completada** muestran un brillo/borde dorado o línea conectora sutil para saber que están protegidas contra Jacks de 1 ojo.

---

## 2. Inventario de Pantallas (MVP)
1. **Auth (`/login`, `/register`):** Formulario limpio, validación inline, sin fricción.
2. **Lobby / Dashboard (`/`):**
   - Resumen rápido de stats (W / L / Win Rate).
   - **Panel de Amigos:** Lista con estado en vivo (`En línea`, `En partida`, `Desconectado`), botón directo **"Retar 1v1"**, solicitudes pendientes y buscador para agregar amigos.
   - Botón secundario **"Crear Sala Privada"** (copiar link).
3. **Mesa de Juego (`/match/[id]`):**
   - **Top/Side Bar:** Perfil del rival (nombre, fichas restantes/secuencias `0/2`, indicador de turno y estado de conexión) + botón Rendirse / Sonido.
   - **Centro:** Tablero 10x10 responsivo (`aspect-square` optimizado). Esquinas `FREE` claramente marcadas.
   - **Inferior:** Mano del jugador (7 cartas en 1v1), con badge visual si una carta es **Dead Card** (botón rápido "Descartar Dead Card") y explicación corta al seleccionar un Jack ("Jack de 2 ojos: coloca en cualquier casilla libre" / "Jack de 1 ojo: remueve una ficha rival").
   - **Modal de Fin de Partida:** Ganador, resumen de secuencias, cambio en historial W/L, y botones **"Revancha (Rematch)"** y **"Volver al Lobby"**.
4. **Historial (`/history`):** Tabla paginada con fecha, oponente, resultado (`Victoria` / `Derrota`), motivo y secuencias.
