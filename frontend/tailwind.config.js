/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#18783b',   // main green
          dark: '#1c7739',      // darker green
          light: '#70b03b',     // lighter green
          gold: '#c09e00',      // gold accent
        },
      },
    },
  },
  plugins: [],
}