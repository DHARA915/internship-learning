import type { Config } from 'tailwindcss';

/**
 * Design tokens. Every colour is a CSS variable defined in src/index.css (light in :root,
 * dark under .dark), so components never need `dark:` variants for colours.
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        xxs: ['10px', '14px'],
        xs: ['12px', '16px'],
        sm: ['13px', '18px'],
        base: ['14px', '20px'],
        md: ['15px', '22px'],
        lg: ['18px', '28px'],
        xl: ['20px', '28px'],
      },
      colors: {
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), soft: v('primary-soft'), line: v('primary-line'), fg: v('primary-fg') },
        nav: { active: v('nav-active'), tint: v('surface-nav') },
        danger: { DEFAULT: v('danger'), hover: v('danger-hover'), soft: v('danger-soft'), line: v('danger-line'), text: v('danger-text') },
        success: { DEFAULT: v('success'), soft: v('success-soft'), line: v('success-line') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft') },
        online: v('online'),
        offline: v('offline'),
        ink: {
          DEFAULT: v('ink'), strong: v('ink-strong'), body: v('ink-body'), soft: v('ink-soft'), meta: v('ink-meta'),
          muted: v('ink-muted'), label: v('ink-label'), icon: v('ink-icon'),
        },
        canvas: v('canvas'),
        surface: {
          DEFAULT: v('surface'), cell: v('surface-cell'), head: v('surface-head'), field: v('surface-field'),
          button: v('surface-button'), icon: v('surface-icon'), find: v('surface-find'), photo: v('surface-photo'),
        },
        checkbox: v('checkbox'),
        line: {
          DEFAULT: v('line'), card: v('line-card'), header: v('line-header'), field: v('line-field'),
          filter: v('line-filter'), check: v('line-check'), photo: v('line-photo'),
        },
        backdrop: v('backdrop'),
        toast: v('toast'),
      },
      borderRadius: { DEFAULT: '6px', sm: '2px', md: '6px', lg: '8px', xl: '12px', '2xl': '16px' },
      boxShadow: {
        card: '0px 0px 10px rgba(0, 0, 0, 0.05)',
        pop: '0 10px 30px rgba(0, 0, 0, 0.16)',
        nav: 'rgba(20, 20, 30, 0.25) 0px 4px 10px -2px',
        drawer: '-8px 0 30px rgba(0, 0, 0, 0.12)',
      },
      keyframes: {
        fade: { from: { opacity: '0' } },
        pop: { from: { transform: 'scale(.96)', opacity: '0' } },
        slide: { from: { transform: 'translateX(100%)' } },
        toast: { from: { transform: 'translateX(24px)', opacity: '0' } },
      },
      animation: {
        fade: 'fade .15s ease-out', pop: 'pop .16s ease-out', slide: 'slide .22s ease-out', toast: 'toast .2s ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config;
