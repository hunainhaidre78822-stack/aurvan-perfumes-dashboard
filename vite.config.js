import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5180,
  },
  build: {
    // Recharts + Supabase client are the heaviest chunks in this internal tool.
    chunkSizeWarningLimit: 650,
  },
});
