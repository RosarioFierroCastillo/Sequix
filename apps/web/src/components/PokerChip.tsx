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

  if (size === "sm") {
    return (
      <span
        className={`pointer-events-none relative inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-dashed bg-gradient-to-br text-[8px] ${palette} shadow-[0_2px_6px_rgba(0,0,0,0.6)] ${
          locked ? "ring-2 ring-gold-bright shadow-[0_0_10px_rgba(243,217,125,0.85)]" : ""
        }`}
      >
        <span className="flex h-[70%] w-[70%] items-center justify-center rounded-full border border-white/35 bg-black/25 font-bold text-white">
          {locked ? "★" : symbol}
        </span>
      </span>
    );
  }

  // Board chip: anchored to bottom-right (~56% size) so the card's top-left rank & suit stay clearly visible
  return (
    <span
      className={`chip-drop pointer-events-none absolute bottom-0.5 right-0.5 flex h-[56%] w-[56%] items-center justify-center rounded-full border-[1.5px] sm:border-2 border-dashed bg-gradient-to-br text-[8px] sm:text-[10px] ${palette} shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
        locked ? "ring-2 ring-gold-bright shadow-[0_0_10px_rgba(243,217,125,0.9)]" : ""
      }`}
    >
      <span className="flex h-[68%] w-[68%] items-center justify-center rounded-full border border-white/35 bg-black/25 font-bold text-white shadow-inner">
        {locked ? "★" : symbol}
      </span>
    </span>
  );
}
