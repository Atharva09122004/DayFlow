/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50:  '#faf8f5',
          100: '#f0e8db',
          200: '#e1cfb4',
          300: '#d0af83',
          400: '#c2935b',
          500: '#b67a3d',
          600: '#a36332',
          700: '#874d2b',
          800: '#6f3f27',
          900: '#5a3422',
          950: '#301a0f',
        },
        emerald: {
          50:  '#ecfdf5',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
        },
        surface: {
          900: '#000000',
          800: '#09090b',
          700: '#18181b',
          600: '#27272a',
          500: '#3f3f46',
          400: '#52525b',
          300: '#71717a',
        },
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #c2935b 0%, #a36332 100%)',
        'gradient-dark':  'linear-gradient(135deg, #000000 0%, #09090b 100%)',
        'gradient-card':  'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)',
        'gradient-glass': 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
      },
      boxShadow: {
        'glow':       '0 0 20px rgba(182,122,61,0.2)',
        'glow-sm':    '0 0 10px rgba(182,122,61,0.15)',
        'card':       '0 4px 24px rgba(0,0,0,0.6)',
        'card-hover': '0 8px 32px rgba(0,0,0,0.8)',
        'glass':      'inset 0 1px 0 rgba(255,255,255,0.05)',
      },
      borderRadius: {
        'xl':  '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      animation: {
        'fade-in':   'fadeIn 0.3s ease-out',
        'slide-up':  'slideUp 0.3s ease-out',
        'slide-in':  'slideIn 0.3s ease-out',
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
        'shimmer':   'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn:   { from: { opacity: '0' },                     to: { opacity: '1' } },
        slideUp:  { from: { transform: 'translateY(8px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        slideIn:  { from: { transform: 'translateX(-8px)', opacity: '0' }, to: { transform: 'translateX(0)', opacity: '1' } },
        pulseDot: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.4' } },
        shimmer:  { from: { backgroundPosition: '-200% 0' }, to: { backgroundPosition: '200% 0' } },
      },
    },
  },
  plugins: [],
};
