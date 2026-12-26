const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx}", "./components/**/*.js", "./lib/**/*.js"],
  theme: { extend: {
    fontFamily: { bn: ["var(--font-bn)", "Inter", "sans-serif"] },
    colors: { bg: c("bg"), surface: c("surface"), border: c("border"), fg: c("fg"), muted: c("muted"), accent: c("accent"), nav: c("nav"), canvas: c("bg"), primary: c("fg"), subtle: c("border"), "accent-primary": c("accent") },
  } },
  plugins: [],
};
