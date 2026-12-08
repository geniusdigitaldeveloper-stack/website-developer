/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        wine: {
          50: '#fcf3f6',
          100: '#f8e4eb',
          200: '#f0c5d4',
          300: '#e299b2',
          400: '#cc6489',
          500: '#b13f69',
          600: '#962c56',
          700: '#7d1f46',
          800: '#68193b',
          900: '#561733',
          950: '#330819'
        },
        ink: {
          DEFAULT: '#1f1417',
          soft: '#4a3a3e',
          mute: '#7b6a6f'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'Times New Roman', 'serif']
      },
      borderRadius: {
        '4xl': '2rem'
      },
      boxShadow: {
        glass: '0 12px 32px -14px rgba(64, 18, 34, 0.45), inset 0 1px 0 rgba(255,255,255,0.65)',
        wine: '0 18px 40px -16px rgba(104, 25, 59, 0.75)'
      },
      screens: {
        xs: '420px',
        '3xl': '1920px',
        '4xl': '2560px'
      }
    }
  },
  plugins: []
};
