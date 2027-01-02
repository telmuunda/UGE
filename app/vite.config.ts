import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
// model file -> content hash, written by scripts/copy-data.mjs before every dev/build
const versionsFile = new URL('./model-versions.json', import.meta.url);
const modelVersions: Record<string, string> = fs.existsSync(versionsFile) ? JSON.parse(fs.readFileSync(versionsFile, 'utf8')) : {};
export default defineConfig({
  base: process.env.VITE_BASE || './', // './' works locally, in Capacitor and on Pages; CI may set /UGE/
  define: { __MODEL_VERSIONS__: JSON.stringify(modelVersions) },
  plugins: [react()],
  server: { host: true, fs: { allow: ['..'] } },
  preview: { host: true, port: 4173 },
  build: { chunkSizeWarningLimit: 2000 },
});
