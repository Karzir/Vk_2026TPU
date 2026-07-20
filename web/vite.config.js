import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  server: {
    port: 5175,
    proxy: {
      '/api': 'http://localhost:3003',
      '/ws': { target: 'ws://localhost:3003', ws: true },
    },
  },
});
