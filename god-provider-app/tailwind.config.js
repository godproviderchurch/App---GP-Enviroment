/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f4f7fa',
          100: '#e3ebf3',
          200: '#c5d8e8',
          300: '#9abdd9',
          400: '#224766', // Indigo Dye
          500: '#1a364d',
          600: '#122435', // Prussian Blue (Main Brand)
          700: '#0e1c2a',
          800: '#09131c',
          900: '#050a0f',
        },
        accent: {
          DEFAULT: '#CC361E', // Sinopia
          hover: '#b32f1a',
        },
        background: {
          DEFAULT: '#EFEFEF', // Anti-flash
        },
        secondary: {
          DEFAULT: '#B3B3B3', // Silver
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
