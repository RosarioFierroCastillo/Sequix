import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        felt: {
          deep: "#061b14",
          base: "#0b2e22",
          light: "#134634",
        },
        wood: {
          dark: "#1a120b",
          mid: "#2c1d12",
          warm: "#3d2817",
        },
        gold: {
          DEFAULT: "#d4af37",
          bright: "#f3d97d",
          dim: "#8c6d1f",
        },
        ivory: "#fdfbf7",
      },
    },
  },
  plugins: [],
};

export default config;
