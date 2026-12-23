import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, projectRoot, '');

  return {
    root: resolve(projectRoot, 'frontend'),
    base: environment.VITE_BASE_PATH || '/',
    define: {
      __APP_VERSION__: JSON.stringify(environment.APP_VERSION || '3.1.0')
    },
    plugins: [vue()],
    publicDir: 'public',
    build: {
      outDir: 'dist',
      emptyOutDir: true
    }
  };
});
