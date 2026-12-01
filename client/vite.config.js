import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The website runs on http://localhost:5173 and forwards /api and /uploads to the backend on port 1237.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:1237',
      '/uploads': 'http://127.0.0.1:1237'
    }
  }
});
