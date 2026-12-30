import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createReadStream, existsSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const api = process.env.API_URL ?? 'http://127.0.0.1:5187';

/** The production build copies the generated CVs into the site. The dev server reads them from where they are. */
const serveCv = (): Plugin => ({
  name: 'serve-cv',
  configureServer(server) {
    server.middlewares.use('/cv', (request, response, next) => {
      const file = fileURLToPath(new URL(`../../cv/output/${basename(request.url ?? '')}`, import.meta.url));
      if (!/\.(pdf|docx|html)$/.test(file) || !existsSync(file)) return next();
      createReadStream(file).pipe(response);
    });
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), serveCv()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    host: '127.0.0.1',
    port: 5287,
    strictPort: true,
    proxy: { '/api': api, '/admin/signin': api, '/admin/signout': api },
  },
  test: {
    testTimeout: 30_000,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
