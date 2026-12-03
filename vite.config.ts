import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  // Development server configuration
  server: {
    port: 5173,
    host: true,
    open: true,
  },

  // Build configuration for demo
  build: {
    outDir: 'dist-demo',
    sourcemap: true,
    // maplibre-gl alone is ~920 kB minified and is already its own chunk.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Vite 8 (Rolldown) only accepts the function form.
        manualChunks(id: string) {
          if (id.includes('/node_modules/maplibre-gl/')) return 'maplibre';
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
            return 'vendor';
          }
        },
      },
    },
  },

  // Optimize dependencies for better performance in development
  optimizeDeps: {
    include: ['maplibre-gl', 'react', 'react-dom'],
  },
});
