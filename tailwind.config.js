import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'glass-surface': '#0b1326',
        'glass-container-lowest': '#060e20',
        'glass-container-low': '#131b2e',
        'glass-container': '#171f33',
        'glass-container-high': '#222a3d',
        'glass-container-highest': '#2d3449',
        'glass-on-surface': '#dae2fd',
        'glass-on-surface-variant': '#c4c7c8',
        'glass-on-primary': '#2f3131',
        'glass-secondary': '#adc9eb',
        'glass-error': '#ffb4ab',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        glass: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.14), 0 4px 16px -4px rgba(2, 6, 23, 0.24)',
        'glass-elevated': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.18), 0 12px 32px -8px rgba(2, 6, 23, 0.36)',
      },
      spacing: {
        'glass-padding': '24px',
      },
    },
  },
  plugins: [
    // Specificity (0,2,1) via `html.glass &` deterministically overrides `.dark` (0,2,0)
    // when Atmospheric Glass mode is enabled alongside dark-mode fallbacks.
    plugin(({ addVariant }) => {
      addVariant('glass', 'html.glass &');
      addVariant('glass-aurora', 'html.glass[data-glass-palette="aurora"] &');
      addVariant('glass-fintech', 'html.glass[data-glass-palette="fintech"] &');
    }),
  ],
}
