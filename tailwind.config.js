/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Noto Sans TC"', '"Microsoft JhengHei"', 'system-ui', 'sans-serif'],
      },
      colors: {
        linen: {
          50: '#FCFBF9',
          100: '#FAF7F2',
          200: '#F2ECE3',
          300: '#E6DDD0',
        },
        rosewood: {
          50: '#FDF4F2',
          100: '#FAE6E1',
          200: '#F3CBC2',
          500: '#C96A5B',
          600: '#B55647',
          700: '#974437',
        },
        sage: {
          50: '#F2F7F4',
          100: '#E1EDE6',
          200: '#C2DBCE',
          500: '#5A8A73',
          600: '#48725E',
          700: '#395A4A',
        },
        honey: {
          50: '#FDF8EC',
          100: '#F9ECCD',
          500: '#D4943A',
          600: '#B87B28',
        },
        plum: {
          50: '#F6F3FA',
          100: '#E9E2F4',
          500: '#7C6FA6',
          600: '#64578C',
        },
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(68, 53, 44, 0.06)',
        card: '0 2px 10px -1px rgba(68, 53, 44, 0.05)',
        modal: '0 24px 48px -12px rgba(45, 34, 28, 0.22)',
      },
    },
  },
  plugins: [],
};
