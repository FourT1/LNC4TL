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
        // Giao diện Sáng duy nhất (0.3.0) — tên màu theo vai trò, không còn tính động từ ảnh.
        // Nền giấy ngà: nền app / nền phụ (thanh, ô nhập) / nền lõm (chip, rãnh) / thẻ / hộp thoại
        paper: {
          DEFAULT: '#f3ede0',
          rail: '#ebe3d2',
          sunk: '#e2d8c3',
          card: '#fffdf8',
          raised: '#fffdf8',
        },
        // Chữ mực: chính (≥ 11:1 trên nền ngà) / phụ (≥ 6:1) / mờ, chú thích (≥ 4:1)
        ink: {
          DEFAULT: '#1e293b',
          soft: '#475569',
          mute: 'rgb(var(--ink-mute) / <alpha-value>)', // #64748b; đậm hơn trên điện thoại (src/index.css)
        },
        // Viền nâu nhạt và viền nhấn mạnh
        line: {
          DEFAULT: '#d9cfbb',
          strong: '#b9ab8e',
        },
        // Màu nhấn nâu đồng: DEFAULT (nền nút/viền), hover (đậm hơn), fg (chữ nhấn ≥ 6:1), on (chữ trên nút)
        accent: {
          DEFAULT: '#8a5a1c',
          hover: '#734a15',
          fg: 'rgb(var(--accent-fg) / <alpha-value>)', // #7a4d14; đậm hơn trên điện thoại
          on: '#ffffff',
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
