"use client";

export function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 text-slate-200">
        <div className="mb-4 flex items-center justify-between border-b border-sky-300/15 pb-3">
          <h2 className="font-display text-lg font-bold text-white">Reglas rápidas</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-sky-300/20 bg-navy-deep px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-sky-400/50"
          >
            Cerrar
          </button>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            <strong className="text-white">¿Cómo se gana?</strong> Forma{" "}
            <strong>2 líneas de 5 fichas</strong> seguidas (horizontal, vertical o diagonal).
          </p>
          <p>
            <strong className="text-sky-300">Las 4 esquinas (FREE):</strong> Cuentan para ambos
            jugadores. Si pones 4 fichas pegadas a una esquina, ya completaste una línea.
          </p>
          <p>
            <strong className="text-amber-300">Compartir fichas:</strong> Tu segunda línea puede
            cruzar y compartir máximo 1 ficha con la primera. Alargar una fila de 5 a 6 no cuenta
            como dos.
          </p>
          <p>
            <strong className="text-emerald-300">J de 2 ojos (♦ / ♣):</strong> Es comodín. Pon tu
            ficha donde quieras (que esté libre).
          </p>
          <p>
            <strong className="text-rose-300">J de 1 ojo (♠ / ♥):</strong> Quita una ficha del otro
            jugador, pero no puedes quitar fichas que ya pertenezcan a una línea de 5 terminada.
          </p>
          <p>
            <strong className="text-white">Carta muerta:</strong> Si las dos casillas de una carta
            ya están ocupadas, descártala en tu turno, agarras otra y sigues jugando normal.
          </p>
        </div>
      </div>
    </div>
  );
}
