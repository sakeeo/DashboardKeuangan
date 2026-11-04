/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0F172A',
          hover: '#020617',
          muted: '#0F172A0A',
        },
        slate: {
          secondary: '#64748B',
          subtle: '#475569',
          border: '#E2E8F0',
          divider: '#F1F5F9',
        },
        sage: {
          DEFAULT: '#059669',
          dark: '#047857',
        },
        background: '#F8FAFC',
        surface: '#FFFFFF',
        status: {
          success: '#22C55E',
          warning: '#EAB308',
          error: '#EF4444',
          info: '#0EA5E9',
        },
      },
      fontFamily: {
        headline: ['Plus Jakarta Sans', 'sans-serif'],
        body: ['DM Sans', 'sans-serif'],
        mono: ['Fira Code', 'monospace'],
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        '3xl': '64px',
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '8px',
        md: '12px',
        lg: '16px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 3px rgba(15, 23, 42, 0.03)',
        DEFAULT: '0 2px 6px rgba(15, 23, 42, 0.05)',
        md: '0 4px 16px rgba(15, 23, 42, 0.07)',
        lg: '0 8px 32px rgba(15, 23, 42, 0.10)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
