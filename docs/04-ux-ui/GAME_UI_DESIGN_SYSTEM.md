# Sistema de Diseño Visual (Game UI Design System) — Sequix

**Owner:** Game UI Designer (`role-ui-designer`)  
**Última actualización:** 2026-12-01

---

## 1. Dirección de Arte: "Mesa de Salón Táctil"
**Sequix** no es una aplicación administrativa ni un dashboard SaaS: cada pantalla debe sentirse como sentarse frente a una **mesa clásica de cartas con paño de fieltro esmeralda, marco de madera caoba y detalles en oro bruñido**.

### Reglas Visuales Estrictas
- Prohibidos los fondos grises corporativos planos (`bg-slate-900` genérico), tablas estilo CRUD y tarjetas KPI tipo CRM.
- Todo contenedor principal simula una superficie física: paño de fieltro (`.tabletop-felt`), tablero de madera (`.wood-frame`) o carta de papel marfil (`#FDFBF7`).

---

## 2. Paleta Oficial y Tokens CSS

| Rol Visual | Token / Valor | Uso Principal |
| :--- | :--- | :--- |
| **Fieltro Base** | `#0b2e22` | Fondo de mesa y bordes exteriores (viñeta oscura `#061b14`) |
| **Fieltro Iluminado** | `#134634` | Centro radial del paño de juego y tapete del salón |
| **Madera Caoba / Nogal** | `#1a120b` / `#2c1d12` | Marco del tablero 10x10 y paneles principales |
| **Oro Bruñido** | `#d4af37` / `#f3d97d` | Biseles, emblema SEQUIX, secuencias completadas, botones de acción clave |
| **Carta Marfil** | `#fdfbf7` | Superficie de cartas en mano y casillas del tablero |
| **Palo Carmesí (♥ ♦)** | `#c81e1e` | Corazones y Diamantes con contraste nítido sobre marfil |
| **Palo Obsidiana (♠ ♣)** | `#111827` | Picas y Tréboles sobre marfil |
| **Ficha Zafiro (Equipo 0)** | `#2563eb` (`●`) | Ficha 3D azul con borde estriado y símbolo circular central |
| **Ficha Rubí / Esmeralda (Equipo 1)** | `#059669` (`◆`) o `#dc2626` | Ficha 3D verde esmeralda brillante con borde estriado y diamante central (alto contraste vs Zafiro) |

---

## 3. Tipografía
- **Display / Títulos / Emblema (`--font-display`):** `Cinzel` (pesos 600, 700, 800) para títulos de juego, logo **SEQUIX**, encabezados de victoria y emblemas.
- **UI / Lectura / Índices de Cartas (`--font-sans`):** `Plus Jakarta Sans` (pesos 400, 500, 600, 700) para máxima legibilidad en el tablero 10x10 y controles.

---

## 4. Anatomía de Componentes de Juego
1. **`PlayingCard`:**
   - Fondo `#fdfbf7`, sombra cálida, esquina superior izquierda con rango + palo.
   - Variante `board` (compacta para 10x10) y `hand` (grande con elevación al hover/selección).
   - **Jacks especiales:** Etiqueta sutil `"COMODÍN"` para 2 ojos (`J♦`, `J♣`) y `"REMOVER"` para 1 ojo (`J♠`, `J♥`).
   - **Dead Card:** Sello ámbar `"MUERTA"` cuando ambas casillas están ocupadas.
2. **`PokerChip`:**
   - Doble aro concéntrico (borde rayado estilo ficha de casino), sombra de contacto sobre la carta y relieve interior.
   - Forma accesible en el centro (`●` vs `◆`).
   - Cuando `locked === true` (secuencia completada): aura dorada brillante + icono de candado/corona.
3. **Overlay de Secuencia (SVG):**
   - Línea dorada luminosa sobre el tablero 10x10 que une los centros de las 5 casillas de cada secuencia completada.
