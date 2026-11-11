import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    // Without globals the whole suite fails with "test is not defined": the
    // existing tests use test/expect without importing them from vitest.
    globals: true
  }
});
