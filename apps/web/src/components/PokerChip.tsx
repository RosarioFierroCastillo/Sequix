import type { ChipColor } from "@sequence/shared-types";

interface PokerChipProps {
  color: ChipColor;
  locked?: boolean;
  size?: "sm" | "md";
}

export function PokerChip({ color, locked = false, size = "md" }: PokerChipProps) {
  // Blue = Electric Sky, Green (opponent in 1v1) = Vibrant Coral for high contrast on blue UI
  const palette =
    color === "blue"
      ? "from-sky-400 to-sky-600 border-white/95"
      : color === "green"
        ? "from-rose-400 to-rose-600 border-white/95"
        : "from-amber-400 to-amber-600 border-white/95";

  const symbol = color === "blue" ? "●" : color === "green" ? "◆" : "▲";

  if (size === "sm") {
    return (
      <span
        className={`pointer-events-none relative inline-flex h-4 w-4 items-center justify-center rounded-full border-2 bg-gradient-to-br text-[8px] font-bold text-white ${palette} shadow-md ${
          locked ? "ring-2 ring-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]" : ""
        }`}
      >
        {locked ? "★" : symbol}
      </span>
    );
  }

  return (
    <span
      className={`chip-drop pointer-events-none absolute bottom-0.5 right-0.5 flex h-[56%] w-[56%] items-center justify-center rounded-full border-2 bg-gradient-to-br text-[8px] sm:text-[10px] font-extrabold text-white ${palette} shadow-[0_3px_8px_rgba(2,6,23,0.45)] ${
        locked ? "ring-2 ring-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" : ""
      }`}
    >
      {locked ? "★" : symbol}
    </span>
  );
}
