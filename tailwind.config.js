/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f5f3ec',
        paper: '#fffefa',
        ink: '#18322d',
        muted: '#697a75',
        line: '#dfe5df',
        forest: {
          DEFAULT: '#1f6f62',
          dark: '#17564d',
          soft: '#e3f0ec',
        },
        sage: '#9ebcae',
        sun: {
          DEFAULT: '#e7a94b',
          soft: '#fff2d8',
        },
        coral: {
          DEFAULT: '#c85f50',
          soft: '#fbe9e5',
        },
        lilac: {
          DEFAULT: '#7771a8',
          soft: '#eceaf6',
        },
      },
      boxShadow: {
        card: '0 12px 36px rgba(24, 50, 45, 0.07), 0 2px 7px rgba(24, 50, 45, 0.04)',
        float: '0 18px 45px rgba(24, 50, 45, 0.14), 0 3px 10px rgba(24, 50, 45, 0.06)',
      },
    },
  },
  plugins: [],
}
