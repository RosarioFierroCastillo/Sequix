import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        navy: {
          deep: "#050a18",
          mid: "#0c1938",
        },
        gold: {
          DEFAULT: "#fbbf24",
          bright: "#fde047",
        },
      },
    },
  },
  plugins: [],
};

export default config;
