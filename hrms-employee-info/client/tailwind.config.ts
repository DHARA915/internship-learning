import type { Config } from 'tailwindcss';

/**
 * Design tokens. Every colour is a CSS variable defined in src/index.css,
 * so the whole palette (and any extra theme variant) is changed in one place.
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', '16px'],
        sm: ['13px', '18px'],
        base: ['14px', '20px'],
        md: ['15px', '22px'],
        lg: ['16px', '24px'],
        xl: ['19px', '26px'],
      },
      colors: {
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), soft: v('primary-soft'), ink: v('primary-ink') },
        danger: { DEFAULT: v('danger'), hover: v('danger-hover'), soft: v('danger-soft'), line: v('danger-line'), ink: v('danger-ink') },
        success: { DEFAULT: v('success'), soft: v('success-soft') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft'), line: v('warning-line') },
        ink: { DEFAULT: v('ink'), soft: v('ink-soft'), muted: v('ink-muted'), faint: v('ink-faint') },
        line: { DEFAULT: v('line'), strong: v('line-strong'), soft: v('line-soft') },
        surface: { DEFAULT: v('surface'), muted: v('surface-muted'), hover: v('surface-hover'), selected: v('surface-selected') },
        canvas: v('canvas'),
        sidebar: { DEFAULT: v('sidebar'), fg: v('sidebar-fg'), active: v('sidebar-active'), accent: v('sidebar-accent') },
        toast: v('toast'),
      },
      borderRadius: { DEFAULT: '4px', md: '6px', lg: '8px' },
      boxShadow: {
        pop: '0 6px 24px rgba(17, 24, 39, .14)',
        tool: '0 1px 2px rgba(16, 24, 40, .06)',
        bar: '0 -4px 12px rgba(0, 0, 0, .04)',
      },
      keyframes: {
        fade: { from: { opacity: '0' } },
        pop: { from: { transform: 'scale(.97)', opacity: '0' } },
      },
      animation: { fade: 'fade .12s ease-out', pop: 'pop .14s ease-out' },
    },
  },
  plugins: [],
} satisfies Config;
