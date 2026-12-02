import type { ChipColor } from "@sequence/shared-types";

interface PokerChipProps {
  color: ChipColor;
  locked?: boolean;
  size?: "sm" | "md";
}

export function PokerChip({ color, locked = false, size = "md" }: PokerChipProps) {
  const palette =
    color === "blue"
      ? "from-blue-400 via-blue-600 to-blue-900 border-blue-200/90"
      : color === "green"
        ? "from-emerald-400 via-emerald-600 to-emerald-900 border-emerald-200/90"
        : "from-rose-400 via-rose-600 to-rose-900 border-rose-200/90";

  const symbol = color === "blue" ? "●" : color === "green" ? "◆" : "▲";
  const innerSize = size === "sm" ? "h-4 w-4 text-[8px]" : "inset-1 sm:inset-1.5 text-[10px] sm:text-xs";

  return (
    <span
      className={`chip-drop pointer-events-none absolute ${
        size === "sm" ? "relative inline-flex" : ""
      } ${innerSize} flex items-center justify-center rounded-full border-2 border-dashed bg-gradient-to-br ${palette} shadow-[0_3px_8px_rgba(0,0,0,0.65)] ${
        locked ? "ring-2 ring-gold-bright shadow-[0_0_12px_rgba(243,217,125,0.85)]" : ""
      }`}
    >
      <span className="flex h-[70%] w-[70%] items-center justify-center rounded-full border border-white/35 bg-black/25 font-bold text-white shadow-inner">
        {locked ? "★" : symbol}
      </span>
    </span>
  );
}
