import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 前端直连后端绝对地址(默认8000)，后端已开启CORS，无需proxy
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: false },
});
