# Reglas Oficiales de Sequence — Especificación Técnica

**Owner:** Product Owner (`role-product-owner`) & QA (`role-qa-tester`)  
**Propósito:** Definir sin ambigüedades cada regla de Sequence para que `packages/game-engine` y los tests unitarios sean 100% deterministas.

---

## 1. Componentes del Juego
- **Tablero:** Matriz de **10 filas x 10 columnas** (`row: 0..9`, `col: 0..9`, total 100 casillas).
  - **4 Esquinas `FREE` (Comodín):** `(0,0)`, `(0,9)`, `(9,0)`, `(9,9)`. Cuentan como ficha propia para **todos** los jugadores/equipos en cualquier dirección, y no se puede colocar ni remover ficha sobre ellas.
  - **96 Casillas de Cartas:** Representan las 48 cartas no-J de una baraja estándar (A, 2, 3, 4, 5, 6, 7, 8, 9, 10, Q, K en los 4 palos `♠ ♥ ♦ ♣`), apareciendo **exactamente 2 veces** cada una en el tablero según el layout estándar oficial de Sequence.
- **Mazo:** **104 cartas** (2 barajas completas de 52 cartas, incluyendo 8 Jacks en total: 4 de un ojo y 4 de dos ojos).
- **Fichas:**
  - 2 jugadores/equipos: Azul vs Verde (o Rojo vs Azul; en 1v1 cada jugador tiene su color).
  - 3 jugadores/equipos (Fase 2): Azul vs Verde vs Rojo.

---

## 2. Preparación y Tamaño de Mano
- El servidor baraja las 104 cartas usando Fisher-Yates con entropía criptográfica (`crypto.randomInt`).
- Cartas iniciales por jugador según número de jugadores:
  - **2 jugadores (MVP):** **7 cartas** por jugador.
  - **3 jugadores:** 6 cartas por jugador.
  - **4 jugadores (2v2):** 6 cartas por jugador.
  - **6 jugadores (3x2):** 5 cartas por jugador.
  - **8 o 9 jugadores:** 4 cartas por jugador.
- En el MVP (1v1), el jugador inicial se elige aleatoriamente (o alterna en revancha).

---

## 3. Estructura de un Turno
En su turno, un jugador realiza la siguiente secuencia:

1. **(Opcional) Descarte de Dead Card:**
   - Una carta es **Dead Card** si **ambas** casillas correspondientes en el tablero ya están ocupadas por fichas (propias o del rival).
   - *Nota:* Los Jacks nunca son Dead Cards mientras haya al menos 1 casilla libre (2 ojos) o 1 ficha rival removible (1 ojo).
   - Regla oficial: Un jugador puede descartar **máximo 1 Dead Card** al inicio de su turno, robar inmediatamente 1 carta de reemplazo y **continuar su turno** para jugar una carta.
2. **Jugar 1 Carta de la Mano:**
   - **Carta Normal (A..10, Q, K):** El jugador selecciona la carta y elige una de las 2 casillas del tablero que coincidan con esa carta y esté **vacía**. Se coloca una ficha de su color.
   - **Jack de Dos Ojos (`J♦`, `J♣` — Wild):** El jugador selecciona cualquier casilla **vacía** del tablero (excepto las 4 esquinas `FREE`) y coloca una ficha de su color.
   - **Jack de Un Ojo (`J♠`, `J♥` — Anti-Wild):** El jugador selecciona una casilla ocupada por una ficha **de un oponente** y la **remueve** del tablero.
     - **Restricción Crítica:** NO se puede remover una ficha que ya forme parte de una **secuencia completada** (bloqueada).
3. **Evaluación de Secuencias:**
   - Tras colocar una ficha, el servidor verifica si se formó una nueva secuencia de **5 fichas consecutivas** del mismo equipo (horizontal, vertical o ambas diagonales).
   - Una esquina `FREE` cuenta como ficha del equipo evaluado.
   - **Regla de Secuencia Compartida:** Para formar una *segunda* secuencia, esta puede compartir **como máximo 1 ficha** con una secuencia ya completada del mismo equipo. (Es decir, extender una línea de 5 a 6, 7, 8 o 9 fichas en la misma dirección NO cuenta como 2 secuencias; para contar como segunda secuencia en la misma línea se necesitarían 9 fichas nuevas + 1 compartida = al menos 9/10 fichas según orientación, o cruzarse en 1 sola ficha en otra dirección).
   - Todas las fichas que integran una secuencia completada quedan marcadas como **bloqueadas (`locked`)** para protegerlas de Jacks de 1 ojo.
4. **Verificación de Victoria:**
   - **2 equipos / 1v1 (MVP):** Gana el primer equipo/jugador en completar **2 secuencias**.
   - **3 equipos (Fase 2):** Gana el primer equipo/jugador en completar **1 secuencia**.
5. **Robo de Carta (si el juego no ha terminado):**
   - La carta jugada va a la pila de descarte.
   - El jugador roba **1 carta** del mazo.
   - Si el mazo llega a 0 cartas, el servidor toma la pila de descarte, la baraja y la convierte en el nuevo mazo.
6. **Cambio de Turno:** Pasa al siguiente jugador en orden horario.

---

## 4. Casos Borde (Edge Cases) Obligatorios
1. **Empate por Mazo Agotado:** Si tanto el mazo como la pila de descarte están vacíos y ningún jugador puede realizar jugada válida (todas las manos vacías o sin jugadas posibles), la partida termina en empate (`draw`) o por mayor cantidad de secuencias (1 vs 0).
2. **Múltiples Secuencias en un Solo Movimiento:** Si una sola ficha conecta dos direcciones distintas (ej. completa horizontal y vertical al mismo tiempo compartiendo esa única ficha recién puesta), ambas cuentan como secuencias válidas y otorgan victoria inmediata en 1v1 (2 secuencias).
3. **Desconexión / Abandono:** Si un jugador se desconecta, se inicia un temporizador de gracia configurable (ej. 90 segundos en MVP). Si no vuelve, el oponente puede reclamar victoria por abandono o esperar.
