// Colours are CSS variables (see src/index.css), so one class serves both themes.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        paper: v("paper"), band: v("band"), ink: v("ink"), muted: v("muted"), line: v("line"),
        frozen: v("frozen"), neck: v("neck"), trained: v("trained"), before: v("before"),
      },
      fontFamily: {
        serif: ['"Vollkorn Variable"', "Georgia", "serif"],
        sans: ['"Cabin Variable"', '"Gill Sans"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
