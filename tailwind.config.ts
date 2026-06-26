import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#FAF7F0",
        ink: "#111111",
        primary: "#2D5BFF",
        secondary: "#FF4D8D",
        success: "#3DDC84",
        pending: "#FFD23F",
        danger: "#FF5A4D",
        gold: "#FFC83D",
      },
      boxShadow: {
        hard: "4px 4px 0 #111111",
        "hard-lg": "6px 6px 0 #111111",
      },
      fontFamily: {
        head: ["var(--font-grotesk)", "system-ui", "sans-serif"],
        sans: ["system-ui", "sans-serif"],
      },
      borderRadius: { crisp: "4px" },
    },
  },
  plugins: [],
};
export default config;
