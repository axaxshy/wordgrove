/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f7f8f3',
        paper: '#ffffff',
        ink: '#20342e',
        muted: '#6f7d78',
        line: '#e3e7e4',
        forest: {
          DEFAULT: '#2eaa6f',
          dark: '#208653',
          soft: '#dff4e9',
        },
        sage: '#9ed4b5',
        sun: {
          DEFAULT: '#ffc84a',
          soft: '#fff3c4',
        },
        coral: {
          DEFAULT: '#ff6b5f',
          soft: '#ffe8e5',
        },
        lilac: {
          DEFAULT: '#8e7be8',
          soft: '#eeeaff',
        },
        sky: {
          DEFAULT: '#1cb0f6',
          dark: '#1397d6',
          soft: '#def4ff',
        },
      },
      boxShadow: {
        card: '0 4px 0 #dfe5e1',
        float: '0 6px 0 #d7dfda, 0 14px 28px rgba(32, 52, 46, 0.10)',
      },
    },
  },
  plugins: [],
}
