import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: process.env.VITE_BASE || './', // './' works locally, in Capacitor and on Pages; CI may set /UGE/
  plugins: [react()],
  server: { host: true, fs: { allow: ['..'] } },
  preview: { host: true, port: 4173 },
  build: { chunkSizeWarningLimit: 2000 },
});
