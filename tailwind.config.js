/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#F8F7F4',
        card: '#FFFFFF',
        borderSoft: '#E7E5E0',
        ink: '#1F1E1C',
        muted: '#73706A',
      },
    },
  },
  plugins: [],
};
