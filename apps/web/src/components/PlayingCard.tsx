import type { CardCode } from "@sequence/shared-types";
import { formatCardDisplay } from "@/lib/cards";

interface PlayingCardProps {
  card: CardCode | "FREE";
  variant?: "board" | "hand";
  selected?: boolean;
  isDead?: boolean;
  highlighted?: boolean;
  canPlay?: boolean;
  isLastMove?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  children?: React.ReactNode;
}

export function PlayingCard({
  card,
  variant = "board",
  selected = false,
  isDead = false,
  highlighted = false,
  canPlay = false,
  isLastMove = false,
  disabled = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
  children,
}: PlayingCardProps) {
  const display = formatCardDisplay(card);

  if (card === "FREE") {
    return (
      <div
        className="relative flex h-full w-full flex-col items-center justify-center rounded-md border border-indigo-400/50 bg-gradient-to-br from-[#172a5c] to-[#0b1533] text-indigo-200 select-none"
        title="Esquina FREE (Comodín para ambos jugadores)"
      >
        <span className="text-xs sm:text-base leading-none">✦</span>
        <span className="mt-0.5 font-display text-[6px] sm:text-[8px] font-bold tracking-wider">
          FREE
        </span>
        {children}
      </div>
    );
  }

  const suitColor = display.isRed ? "text-[#e11d48]" : "text-slate-900";

  if (variant === "board") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`card-ivory relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded sm:rounded-md transition duration-150 select-none ${
          highlighted
            ? "cell-target-pulse z-10 scale-[1.03] cursor-pointer ring-2 ring-sky-400"
            : isLastMove
              ? "z-10 ring-2 ring-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.85)]"
              : ""
        } ${canPlay ? "cursor-pointer hover:brightness-105" : disabled ? "cursor-default" : ""}`}
      >
        <div
          className={`absolute left-0.5 top-0.5 flex items-center gap-[1px] rounded bg-slate-50/95 px-0.5 text-[8px] sm:text-[10px] font-extrabold leading-none ${suitColor}`}
        >
          <span>{display.rank}</span>
          <span className="text-[7px] sm:text-[9px]">{display.suitSymbol}</span>
        </div>

        {isLastMove && (
          <span
            title="Última jugada"
            className="last-move-dot absolute right-0.5 top-0.5 z-20 h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-sky-400 ring-1 ring-white shadow-[0_0_8px_#38bdf8]"
          />
        )}

        <span className={`mt-1.5 text-xs sm:text-lg leading-none opacity-80 ${suitColor}`}>
          {display.suitSymbol}
        </span>

        {children}
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`card-ivory group relative flex h-[74px] w-full max-w-[66px] sm:h-24 sm:w-16 flex-col items-center justify-between rounded-lg sm:rounded-xl p-1 sm:p-1.5 transition-all duration-150 select-none ${
        selected
          ? "-translate-y-2 sm:-translate-y-3 ring-2 ring-sky-400 shadow-[0_12px_24px_rgba(56,189,248,0.4)]"
          : "hover:-translate-y-1 hover:shadow-xl"
      } ${isDead ? "opacity-80 ring-1 ring-amber-400" : ""} disabled:cursor-not-allowed disabled:opacity-55`}
    >
      <div
        className={`flex w-full items-center justify-between text-[11px] sm:text-sm font-extrabold leading-none ${suitColor}`}
      >
        <span>{display.rank}</span>
        <span>{display.suitSymbol}</span>
      </div>

      <span className={`text-lg sm:text-2xl leading-none ${suitColor}`}>{display.suitSymbol}</span>

      <div className="w-full text-center leading-none">
        {display.isTwoEyedJack ? (
          <span className="block truncate rounded bg-gradient-to-r from-sky-500 to-indigo-600 px-0.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-tight text-white">
            Comodín
          </span>
        ) : display.isOneEyedJack ? (
          <span className="block truncate rounded bg-rose-600 px-0.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-tight text-white">
            Quitar
          </span>
        ) : isDead ? (
          <span className="block truncate rounded bg-amber-500 px-0.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-tight text-slate-950">
            Muerta
          </span>
        ) : (
          <span
            className={`block text-right text-[9px] sm:text-[10px] font-bold opacity-65 ${suitColor}`}
          >
            {display.rank}
          </span>
        )}
      </div>
    </button>
  );
}
