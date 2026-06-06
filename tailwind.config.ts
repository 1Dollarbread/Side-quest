import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["'Sora'", "system-ui", "sans-serif"] },
      colors: {
        ink: "#17201A",
        moss: "#335C45",
        fern: "#4F8A5B",
        ember: "#D97B44",
        skyglass: "#DDEEEF",
        parchment: "#F7F1E4",
      },
      boxShadow: { soft: "0 18px 45px rgba(23,32,26,0.12)" },
    },
  },
  plugins: [],
};
export default config;
