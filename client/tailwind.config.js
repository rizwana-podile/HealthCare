/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f7ff',
          100: '#e0efff',
          200: '#bae0fd',
          300: '#7cc7fc',
          400: '#38aaf8',
          500: '#0e8fe9',
          600: '#0271c7',
          700: '#035aa1',
          800: '#074c85',
          900: '#0c406e',
        },
        pastel: {
          blue: '#eef6ff',
          ice: '#f6faff',
          mint: '#ecfdf5',
          lavender: '#f3f6ff',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(12, 64, 110, 0.06), 0 4px 16px rgba(14, 143, 233, 0.05)',
        soft: '0 8px 30px rgba(12, 64, 110, 0.08)',
      },
    },
  },
  plugins: [],
};
