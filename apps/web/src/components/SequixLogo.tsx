export function SequixLogo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const titleSize =
    size === "lg" ? "text-4xl sm:text-5xl" : size === "sm" ? "text-xl" : "text-2xl sm:text-3xl";

  return (
    <span
      className={`font-display inline-block font-bold tracking-[0.12em] text-transparent bg-clip-text bg-gradient-to-r from-white via-sky-300 to-indigo-300 select-none ${titleSize}`}
    >
      SEQUIX
    </span>
  );
}
