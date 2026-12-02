export function SequixLogo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const titleSize =
    size === "lg" ? "text-4xl sm:text-5xl" : size === "sm" ? "text-xl" : "text-2xl sm:text-3xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/60 bg-gradient-to-br from-gold-bright/25 via-wood-mid to-wood-dark shadow-lg">
        <span className="font-display text-lg font-extrabold text-gold-bright">S</span>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-b from-gold-bright via-gold to-amber-600 ${titleSize}`}
        >
          SEQUIX
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-200/70 uppercase">
          <span>♠</span>
          <span>♥</span>
          <span>Tabletop</span>
          <span>♦</span>
          <span>♣</span>
        </span>
      </div>
    </div>
  );
}
