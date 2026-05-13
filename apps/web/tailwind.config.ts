import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#20201c",
        paper: "#f7f3ea",
        panel: "#ece5d8",
        rail: "#d8d0bf",
        slate: "#2f3b40",
        copper: "#a85f3a",
        olive: "#6f7a46",
        signal: "#d7a443"
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular"]
      },
      boxShadow: {
        hairline: "inset 0 0 0 1px rgba(32, 32, 28, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;
