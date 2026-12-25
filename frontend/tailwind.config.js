/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0B1120",
        surface: "#151E2E",
        border: "#2A3649",
        primary: "#2DD4BF",
        accent: "#FBBF24",
        ink: "#F1F5F9",
        muted: "#94A3B8",
        success: "#4ADE80",
        warning: "#FB923C",
        danger: "#F87171",
      },
    },
  },
  plugins: [],
};
