import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(async () => ({
  plugins: [react()],
  clearScreen: false,
  worker: {
    format: "es" as const,
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    // lunar-typescript là 1 module đơn ~575kB (bảng dữ liệu lịch), không tách nhỏ hơn được.
    // App desktop offline, load từ đĩa cục bộ → nâng ngưỡng cảnh báo.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Tách vendor chunk độc lập
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return;
          if (id.includes("iztro")) return "vendor-iztro";
          if (id.includes("lunar-typescript")) return "vendor-lunar";
          if (/[\\/](react|react-dom|scheduler|lucide-react)[\\/]/.test(id)) return "vendor-react";
        },
      },
    },
  },
}));
