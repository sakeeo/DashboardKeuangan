/** @type {import('tailwindcss').Config} */
const v = (n) => `rgb(var(--c-${n}) / <alpha-value>)`;

module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        background: v('background'),
        surface: { DEFAULT: v('surface'), 2: v('surface-2') },
        line: v('line'),
        divider: v('divider'),
        fg: { DEFAULT: v('fg'), muted: v('fg-muted'), subtle: v('fg-subtle') },
        primary: { DEFAULT: v('primary'), hover: v('primary-hover') },
        'on-primary': v('on-primary'),
        hero: v('hero'),
        'on-hero': v('on-hero'),
        accent: { DEFAULT: v('accent'), hover: v('accent-hover'), fg: v('accent-fg') },
        'on-accent': v('on-accent'),
        status: {
          success: { DEFAULT: v('success'), fg: v('success-fg') },
          warning: { DEFAULT: v('warning'), fg: v('warning-fg') },
          error: { DEFAULT: v('error'), fg: v('error-fg') },
          info: { DEFAULT: v('info'), fg: v('info-fg') },
        },
        scrim: v('scrim'),
        side: { DEFAULT: v('side'), 2: v('side-2'), tile: v('side-tile'), fg: v('side-fg'), on: v('side-on') },
        ctl: { DEFAULT: v('ctl'), fg: v('ctl-fg') },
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
        xl: '18px',
        '2xl': '22px',
        '3xl': '28px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 3px rgba(30, 80, 100, 0.05)',
        DEFAULT: '0 2px 6px rgba(30, 80, 100, 0.07)',
        md: '0 4px 16px rgba(30, 80, 100, 0.09)',
        lg: '0 8px 32px rgba(30, 80, 100, 0.14)',
        card: '0 2px 8px rgba(30, 80, 100, 0.06)',
        hero: '0 10px 30px rgba(30, 80, 100, 0.10)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
