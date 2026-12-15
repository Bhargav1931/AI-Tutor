import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#FAF8F4',
          linen: '#F3EFE6',
          muted: '#EAE4D7',
          border: '#E4DECF',
          strong: '#D4CCB8',
        },
        ink: {
          DEFAULT: '#1B1F23',
          secondary: '#4E5660',
          muted: '#737B85',
        },
        forest: {
          DEFAULT: '#14534B',
          hover: '#0E3E38',
          light: '#1E6F64',
          tint: '#E7F2EF',
          border: '#BDD8D1',
        },
        ochre: {
          DEFAULT: '#B86E14',
          hover: '#94560D',
          tint: '#FCF2E1',
          border: '#EED3A7',
        },
      },
      fontFamily: {
        serif: ['"Fraunces"', 'Georgia', 'Cambria', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(27, 31, 35, 0.04), 0 4px 14px rgba(27, 31, 35, 0.03)',
        card: '0 1px 3px rgba(27, 31, 35, 0.05), 0 8px 24px rgba(27, 31, 35, 0.04)',
        composer: '0 4px 20px rgba(20, 83, 75, 0.08), 0 1px 3px rgba(27, 31, 35, 0.06)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.35rem',
      },
    },
  },
  plugins: [],
};

export default config;
