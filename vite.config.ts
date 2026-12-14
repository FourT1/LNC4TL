import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Nguồn số phiên bản DUY NHẤT: src-tauri/tauri.conf.json (Android versionName/versionCode cũng lấy từ đây).
import tauriConf from "./src-tauri/tauri.conf.json";

// Khi chạy `tauri android dev` lên điện thoại thật, Tauri đặt TAURI_DEV_HOST là IP của PC.
// (repo không cài @types/node nên khai báo tối thiểu cho `process`)
declare const process: { env: Record<string, string | undefined> };
const host = process.env.TAURI_DEV_HOST;

// https://vitejs.dev/config/
export default defineConfig(async () => ({
  plugins: [react()],
  // Hằng số build: phiên bản app + ngày build (dd/MM/yyyy) cho src/core/version.ts
  define: {
    __APP_VERSION__: JSON.stringify(tauriConf.version),
    __APP_BUILD_DATE__: JSON.stringify(new Date().toLocaleDateString("en-GB")),
  },
  clearScreen: false,
  worker: {
    format: "es" as const,
  },
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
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
