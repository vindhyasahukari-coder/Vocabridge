/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eef9f9',
          100: '#cdeeed',
          200: '#9cdcda',
          300: '#5ec4c1',
          400: '#30a8a4',
          500: '#1a8c88',
          600: '#14706d',
          700: '#125a57',
          800: '#134847',
          900: '#133d3b',
          950: '#072322',
        },
        accent: {
          400: '#f97316',
          500: '#ea6c0b',
        },
        surface: {
          DEFAULT: '#f8fffe',
          dark:    '#0f1f1e',
        },
      },
      fontFamily: {
        sans:  ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        mono:  ['var(--font-mono)', 'monospace'],
      },
      animation: {
        'fade-in':    'fadeIn 0.4s ease-out both',
        'slide-up':   'slideUp 0.4s ease-out both',
        'pulse-ring': 'pulseRing 1.5s ease-out infinite',
      },
      keyframes: {
        fadeIn:    { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp:   { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        pulseRing: {
          '0%':   { transform: 'scale(0.95)', boxShadow: '0 0 0 0 rgba(30,168,164,0.6)' },
          '70%':  { transform: 'scale(1)',    boxShadow: '0 0 0 12px rgba(30,168,164,0)' },
          '100%': { transform: 'scale(0.95)', boxShadow: '0 0 0 0 rgba(30,168,164,0)' },
        },
      },
    },
  },
  plugins: [],
};
