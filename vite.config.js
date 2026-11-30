import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const frontend = fileURLToPath(new URL('./public', import.meta.url));

export default defineConfig({
  root: 'public',
  publicDir: 'static',
  resolve: { alias: { '@': frontend } },
  plugins: [react(), tailwindcss(), {
    name: 'billiyond-local-api',
    apply: 'serve',
    async configureServer(server) {
      const { localApi } = await import('./scripts/dev.js');
      server.middlewares.use(await localApi());
    }
  }],
  server: {
    host: '127.0.0.1',
    port: Number(process.env.BILLIYOND_PORT || process.env.MOONY_PORT || 4173),
    fs: { allow: [frontend, fileURLToPath(new URL('./node_modules', import.meta.url))] }
  },
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0 }
});
