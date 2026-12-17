import type { Config } from 'tailwindcss';

// Palette: white + soft ash surfaces, charcoal text, teal accent from the logo. Replace these values to re-theme the whole site (storefront + admin).
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          // Teal taken from the BabyNest logo (#468B85 = 500). 600+ keeps white text readable.
          50: '#F1F8F7', 100: '#DDEEEC', 200: '#BBDDD9', 300: '#8EC4BE', 400: '#62A8A1',
          500: '#468B85', 600: '#2F746E', 700: '#265F5A', 800: '#1F4B47', 900: '#183A37',
        },
        // Deep slate from the logo wordmark (#3A555F) for accents/dark surfaces.
        slate: { 500: '#4F6D78', 600: '#3F5B65', 700: '#3A555F', 800: '#2B414A', 900: '#1E2F36' },
        sage: { 50: '#F0F9F4', 100: '#DCF1E4', 200: '#BBE3CB', 500: '#3E9A63', 600: '#2F7F50', 700: '#26663F' },
        sun: { 100: '#FEF3C7', 200: '#FDE68A', 400: '#F5B83D', 500: '#E9A116' },
        ink: {
          50: '#F8FAFC', 100: '#F5F6F8', 200: '#E5E7EB', 300: '#D1D5DB', 400: '#9CA3AF',
          500: '#6B7280', 600: '#4B5563', 700: '#374151', 800: '#1F2937', 900: '#111827',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'var(--font-bn)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'var(--font-bn)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        slideIn: { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        slideInLeft: { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        riseIn: { from: { transform: 'translateY(12px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: { slideInLeft: 'slideInLeft .26s cubic-bezier(.22,.8,.3,1)', slideIn: 'slideIn .28s cubic-bezier(.22,.8,.3,1)', fadeIn: 'fadeIn .2s ease-out', riseIn: 'riseIn .25s ease-out' },
      boxShadow: {
        card: '0 1px 2px rgba(17,24,39,0.04), 0 4px 14px rgba(17,24,39,0.05)',
        pop: '0 16px 48px rgba(17,24,39,0.16)',
      },
      borderRadius: { '2xl': '1rem', '3xl': '1.5rem' },
    },
  },
  plugins: [],
};
export default config;
