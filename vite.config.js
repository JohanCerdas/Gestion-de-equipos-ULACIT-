import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: { input: { main: resolve('index.html'), campus: resolve('campus.html') } },
  },
  base: process.env.GITHUB_PAGES === 'true' ? '/Gestion-de-equipos-ULACIT-/' : '/',
});
