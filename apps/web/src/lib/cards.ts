import type { CardCode } from "@sequence/shared-types";

export function formatCardDisplay(card: CardCode | "FREE"): {
  rank: string;
  suitSymbol: string;
  isRed: boolean;
  isTwoEyedJack: boolean;
  isOneEyedJack: boolean;
} {
  if (card === "FREE") {
    return {
      rank: "FREE",
      suitSymbol: "★",
      isRed: false,
      isTwoEyedJack: false,
      isOneEyedJack: false,
    };
  }
  const suit = card.slice(-1);
  const rank = card.slice(0, -1);
  const suitMap: Record<string, string> = {
    S: "♠",
    H: "♥",
    D: "♦",
    C: "♣",
  };
  return {
    rank,
    suitSymbol: suitMap[suit] ?? suit,
    isRed: suit === "H" || suit === "D",
    isTwoEyedJack: card === "JD" || card === "JC",
    isOneEyedJack: card === "JS" || card === "JH",
  };
}
