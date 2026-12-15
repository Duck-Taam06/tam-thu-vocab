/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        hanzi: ['"Noto Sans SC"', 'KaiTi', 'STKaiti', '"Microsoft YaHei"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
