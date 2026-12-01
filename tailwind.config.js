/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: 'var(--page-background)',
        surface: 'var(--surface)',
        border: 'var(--border)',
        'strong-border': 'var(--strong-border)',
        ink: 'var(--text)',
        muted: 'var(--muted-text)',
        primary: 'var(--primary)',
        'primary-hover': 'var(--primary-hover)',
        focus: 'var(--focus-ring)',
        error: 'var(--error)',
        'error-bg': 'var(--error-background)',
        success: 'var(--success)',
        'success-bg': 'var(--success-background)',
        warning: 'var(--warning)',
        'warning-bg': 'var(--warning-background)',
        earth: {
          50: 'var(--page-background)',
          100: 'var(--surface)',
          200: 'var(--border)',
          300: 'var(--strong-border)',
          700: 'var(--primary)',
          900: 'var(--text)',
        },
        trust: {
          self_declared: 'var(--trust-self)',
          evidence_backed: 'var(--trust-evidence)',
          verified: 'var(--trust-verified)',
        },
        'trust-verified-bg': 'var(--trust-verified-background)',
      },
      fontFamily: {
        sans: ['Noto Sans', 'sans-serif'],
      },
      fontSize: {
        'body-lg': ['1.125rem', { lineHeight: '1.6875rem' }],
        'heading-lg': [
          '1.75rem',
          { lineHeight: '2.125rem', fontWeight: '600' },
        ],
        'heading-md': [
          '1.375rem',
          { lineHeight: '1.75rem', fontWeight: '600' },
        ],
        'heading-sm': [
          '1.125rem',
          { lineHeight: '1.625rem', fontWeight: '600' },
        ],
      },
      minHeight: {
        touch: '3rem',
      },
      maxWidth: {
        reading: '65ch',
      },
    },
  },
  plugins: [],
};
