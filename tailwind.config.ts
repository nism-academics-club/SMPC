import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          900: "#0b1726",
          800: "#0f2236",
          700: "#173352",
        },
        rbi: {
          teal: "#0d7c8a",
          tealDark: "#0a5e69",
          tealLight: "#1ea0b1",
          gold: "#c9a961",
        },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Georgia", "ui-serif", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,0.06), 0 8px 24px -8px rgba(15,23,42,0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
