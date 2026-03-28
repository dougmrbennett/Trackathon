/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4ff',
          100: '#e0e9ff',
          200: '#c2d1ff',
          300: '#93a8ff',
          400: '#6075ff',
          500: '#3b4bff',
          600: '#2027f5',
          700: '#1a1de0',
          800: '#1719b3',
          900: '#0f1060',
          950: '#08093d',
        },
        green: {
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
        }
      }
    }
  },
  plugins: []
};
