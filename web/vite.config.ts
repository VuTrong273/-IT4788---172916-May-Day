import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
      '/teacher-api': {
        target: 'http://160.191.46.107:8090',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/teacher-api/, ''),
      },
    },
  },
});
