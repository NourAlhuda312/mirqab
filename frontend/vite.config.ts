import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const localApi = process.env.MIRQAB_DEV_API_URL || 'http://127.0.0.1:5297';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/v1': { target: localApi },
      '/demo/roads.geojson': { target: localApi },
    },
  },
});
