import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root: resolve(projectRoot, 'frontend'),
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [vue()],
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
