import type { CardCode } from "@sequence/shared-types";
import { formatCardDisplay } from "@/lib/cards";

interface PlayingCardProps {
  card: CardCode | "FREE";
  variant?: "board" | "hand";
  selected?: boolean;
  isDead?: boolean;
  highlighted?: boolean;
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
        <span className="text-sm sm:text-lg leading-none drop-shadow">★</span>
        <span className="mt-0.5 font-display text-[7px] sm:text-[9px] font-bold tracking-wider text-gold-bright/90">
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
        className={`card-ivory relative flex h-full w-full flex-col items-center justify-center rounded-md transition duration-150 select-none ${
          highlighted
            ? "cell-target-pulse z-10 scale-[1.03] cursor-pointer !bg-amber-50 ring-2 ring-gold-bright"
            : isLastMove
              ? "ring-2 ring-sky-400 shadow-lg"
              : "opacity-95"
        } ${disabled && !highlighted ? "cursor-default" : ""}`}
      >
        <span
          className={`absolute left-1 top-0.5 text-[8px] sm:text-[10px] font-extrabold leading-none ${suitColor}`}
        >
          {display.rank}
        </span>
        <span className={`text-sm sm:text-xl leading-none ${suitColor}`}>{display.suitSymbol}</span>
        <span
          className={`hidden sm:block text-[9px] font-bold leading-none mt-0.5 opacity-80 ${suitColor}`}
        >
          {display.rank}
        </span>
        {children}
      </button>
    );
  }

  // Hand variant
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`card-ivory group relative flex h-20 w-14 sm:h-24 sm:w-16 flex-col items-center justify-between rounded-xl p-1.5 transition-all duration-150 select-none ${
        selected
          ? "-translate-y-3 ring-2 ring-gold-bright shadow-[0_12px_24px_rgba(212,175,55,0.45)]"
          : "hover:-translate-y-1.5 hover:shadow-xl"
      } ${isDead ? "opacity-75 ring-1 ring-amber-500/70" : ""} disabled:cursor-not-allowed disabled:opacity-55`}
    >
      <div className={`flex w-full items-center justify-between text-xs sm:text-sm font-extrabold leading-none ${suitColor}`}>
        <span>{display.rank}</span>
        <span>{display.suitSymbol}</span>
      </div>

      <span className={`text-2xl sm:text-3xl leading-none ${suitColor}`}>{display.suitSymbol}</span>

      <div className="w-full text-center">
        {display.isTwoEyedJack ? (
          <span className="block rounded bg-emerald-700 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
            Comodín
          </span>
        ) : display.isOneEyedJack ? (
          <span className="block rounded bg-rose-700 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
            Quitar
          </span>
        ) : isDead ? (
          <span className="block rounded bg-amber-600 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
            Muerta
          </span>
        ) : (
          <span className={`block text-right text-[10px] font-bold opacity-70 ${suitColor}`}>
            {display.rank}
          </span>
        )}
      </div>
    </button>
  );
}
