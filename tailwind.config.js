/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        earth: {
          50: '#faf7f0',
          100: '#f1e9d8',
          200: '#e3d3b6',
          300: '#cfb48b',
          500: '#a27a4e',
          700: '#805b3b',
          900: '#4b3527',
        },
        trust: {
          self_declared: '#a16207',
          evidence_backed: '#15803d',
          verified: '#1d4ed8',
        },
      },
      fontSize: {
        'body-lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'heading-lg': ['2.25rem', { lineHeight: '2.5rem' }],
        'heading-xl': ['3rem', { lineHeight: '1.1' }],
      },
      minHeight: {
        touch: '3rem',
      },
    },
  },
  plugins: [],
};
