/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // Chế độ Tối/Sáng theo thuộc tính data-theme trên <html> (ThemeProvider gắn); Sáng để dành (CH1)
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      // Font hỗ trợ dấu tiếng Việt tốt; offline nên ưu tiên font hệ thống
      fontFamily: {
        sans: [
          'Inter',
          '"Be Vietnam Pro"',
          '"Segoe UI"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
        // DEMO Trống đồng: font tiêu đề lấy cảm hứng văn hoá Việt (chỉ có độ đậm 400)
        display: ['"Viaoda Libre"', '"Be Vietnam Pro"', 'Georgia', 'serif'],
      },
      colors: {
        gold: {
          400: '#fbbf24',
          500: '#f59e0b',
        },
        // 4 tầng bề mặt động theo palette ảnh tháng (mặc định Obsidian #090b10/#0e1118/#131722/#191f2e)
        obsidian: {
          canvas: 'rgb(var(--surface-canvas-rgb) / <alpha-value>)',
          rail: 'rgb(var(--surface-rail-rgb) / <alpha-value>)',
          card: 'rgb(var(--surface-card-rgb) / <alpha-value>)',
          elevated: 'rgb(var(--surface-elevated-rgb) / <alpha-value>)',
        },
        // Màu nhấn động: DEFAULT (viền/nền nhấn, ≥ 3:1), fg (chữ nhấn, ≥ 4.5:1), on (chữ trên nút nhấn)
        accent: {
          DEFAULT: 'rgb(var(--accent-rgb) / <alpha-value>)',
          fg: 'rgb(var(--accent-fg-rgb) / <alpha-value>)',
          on: 'rgb(var(--on-accent-rgb) / <alpha-value>)',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        'palette-in': 'paletteIn 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        paletteIn: {
          '0%': { opacity: '0', transform: 'scale(0.98) translateY(-6px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
