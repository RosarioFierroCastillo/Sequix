import type { CardCode } from "@sequence/shared-types";
import { formatCardDisplay } from "@/lib/cards";

interface PlayingCardProps {
  card: CardCode | "FREE";
  variant?: "board" | "hand";
  selected?: boolean;
  isDead?: boolean;
  /** Visual yellow hint highlight (controlled by hint toggle) */
  highlighted?: boolean;
  /** Whether clicking this board cell is a valid move */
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
        className="relative flex h-full w-full flex-col items-center justify-center rounded-md border border-gold/70 bg-gradient-to-br from-amber-500/30 via-wood-mid to-wood-dark text-gold-bright shadow-inner select-none"
        title="Esquina FREE (Comodín para ambos jugadores)"
      >
        <span className="text-xs sm:text-lg leading-none drop-shadow">★</span>
        <span className="mt-0.5 font-display text-[6px] sm:text-[9px] font-bold tracking-wider text-gold-bright/90">
          FREE
        </span>
        {children}
      </div>
    );
  }

  const suitColor = display.isRed ? "text-[#c81e1e]" : "text-slate-900";

  if (variant === "board") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`card-ivory relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded sm:rounded-md transition duration-150 select-none ${
          highlighted
            ? "cell-target-pulse z-10 scale-[1.03] cursor-pointer !bg-amber-50 ring-2 ring-gold-bright"
            : isLastMove
              ? "z-10 ring-2 ring-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.85)]"
              : "opacity-95"
        } ${canPlay ? "cursor-pointer hover:brightness-105" : disabled ? "cursor-default" : ""}`}
      >
        {/* Top-left rank + suit stays unobstructed even when a PokerChip is placed */}
        <div
          className={`absolute left-0.5 top-0.5 flex items-center gap-[1px] rounded bg-white/85 px-0.5 text-[8px] sm:text-[10px] font-extrabold leading-none ${suitColor}`}
        >
          <span>{display.rank}</span>
          <span className="text-[7px] sm:text-[9px]">{display.suitSymbol}</span>
        </div>

        {/* Last-move indicator dot */}
        {isLastMove && (
          <span
            title="Última jugada"
            className="last-move-dot absolute right-0.5 top-0.5 z-20 h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-sky-400 ring-1 ring-white shadow-[0_0_8px_#38bdf8]"
          />
        )}

        <span className={`mt-1 text-xs sm:text-xl leading-none opacity-80 ${suitColor}`}>
          {display.suitSymbol}
        </span>

        {children}
      </button>
    );
  }

  // Hand variant: responsive width so 7 cards fit in 1 single row even on small phones / iOS Large Text
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`card-ivory group relative flex h-[74px] w-full max-w-[68px] sm:h-24 sm:w-16 flex-col items-center justify-between rounded-lg sm:rounded-xl p-1 sm:p-1.5 transition-all duration-150 select-none ${
        selected
          ? "-translate-y-2 sm:-translate-y-3 ring-2 ring-gold-bright shadow-[0_10px_20px_rgba(212,175,55,0.45)]"
          : "hover:-translate-y-1 hover:shadow-xl"
      } ${isDead ? "opacity-80 ring-1 ring-amber-500/80" : ""} disabled:cursor-not-allowed disabled:opacity-55`}
    >
      <div
        className={`flex w-full items-center justify-between text-[11px] sm:text-sm font-extrabold leading-none ${suitColor}`}
      >
        <span>{display.rank}</span>
        <span>{display.suitSymbol}</span>
      </div>

      <span className={`text-lg sm:text-3xl leading-none ${suitColor}`}>{display.suitSymbol}</span>

      <div className="w-full text-center leading-none">
        {display.isTwoEyedJack ? (
          <span className="block truncate rounded bg-emerald-700 px-0.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-tight text-white">
            Comodín
          </span>
        ) : display.isOneEyedJack ? (
          <span className="block truncate rounded bg-rose-700 px-0.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-tight text-white">
            Quitar
          </span>
        ) : isDead ? (
          <span className="block truncate rounded bg-amber-600 px-0.5 py-0.5 text-[7px] sm:text-[8px] font-bold uppercase tracking-tight text-white">
            Muerta
          </span>
        ) : (
          <span className={`block text-right text-[9px] sm:text-[10px] font-bold opacity-70 ${suitColor}`}>
            {display.rank}
          </span>
        )}
      </div>
    </button>
  );
}
