import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cricket: {
          pitch: "#0a2e1d",
          "pitch-light": "#10472d",
          grass: "#16a34a",
          "grass-glow": "#22c55e",
          amber: "#f59e0b",
          "amber-light": "#fbbf24",
          crease: "#f8fafc",
          leather: "#991b1b",
          dark: "#0b0f17",
          panel: "#111827",
          subtle: "#1f2937",
          border: "#2e3a4e"
        }
      },
      animation: {
        "float-up": "floatUp 2.8s ease-out forwards",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "ping-slow": "ping 2s cubic-bezier(0, 0, 0.2, 1) infinite",
      },
      keyframes: {
        floatUp: {
          "0%": { transform: "translateY(0) scale(0.8)", opacity: "1" },
          "50%": { transform: "translateY(-120px) scale(1.2)", opacity: "0.9" },
          "100%": { transform: "translateY(-260px) scale(0.9)", opacity: "0" }
        }
      }
    },
  },
  plugins: [],
};
export default config;

