/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fdf8f6',
          100: '#f2e8e5',
          200: '#eaddd7',
          300: '#e0c8b6',
          400: '#d4a373', // Couleur bois/old-time
          500: '#bc6c25',
          600: '#dda15e', // Ambre chaleureux
          700: '#8b4513',
          800: '#654321',
          900: '#3d2b1f',
        }
      }
    },
  },
  plugins: [],
}
