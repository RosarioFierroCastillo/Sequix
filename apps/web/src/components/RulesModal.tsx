"use client";

export function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="wood-panel w-full max-w-lg rounded-2xl p-6 text-amber-50">
        <div className="mb-4 flex items-center justify-between border-b border-gold/25 pb-3">
          <h2 className="font-display text-xl font-bold tracking-wider text-gold-bright">
            Cómo Jugar Sequix (1v1)
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gold/30 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-gold/15"
          >
            Cerrar
          </button>
        </div>

        <ul className="space-y-3 text-sm text-amber-100/90 leading-relaxed">
          <li>
            <strong className="text-gold-bright">Objetivo:</strong> Sé el primero en completar{" "}
            <strong>2 secuencias de 5 fichas</strong> en línea (horizontal, vertical o diagonal).
          </li>
          <li>
            <strong className="text-gold-bright">Esquinas FREE (★):</strong> Las 4 esquinas cuentan
            como ficha propia para ambos jugadores. Con 4 fichas tuyas + 1 esquina completas una
            secuencia.
          </li>
          <li>
            <strong className="text-gold-bright">Regla de Secuencia Compartida:</strong> Tu segunda
            secuencia puede compartir <strong>máximo 1 ficha</strong> con la primera (alargar una
            fila de 5 a 6 no cuenta como 2 secuencias).
          </li>
          <li>
            <strong className="text-emerald-300">Jack de 2 Ojos (J♦, J♣):</strong> Es un{" "}
            <strong>Comodín</strong>; coloca tu ficha en cualquier casilla libre del tablero.
          </li>
          <li>
            <strong className="text-rose-300">Jack de 1 Ojo (J♠, J♥):</strong> Remueve{" "}
            <strong>1 ficha del rival</strong>, excepto si esa ficha ya pertenece a una secuencia
            completada (★).
          </li>
          <li>
            <strong className="text-amber-300">Carta Muerta (Dead Card):</strong> Si ambas copias de
            una carta están ocupadas, puedes descartarla al inicio de tu turno, robar otra y seguir
            jugando tu turno.
          </li>
        </ul>
      </div>
    </div>
  );
}
