import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

// Everything except Electron and Node built-ins is bundled, so the packaged
// app carries no node_modules. Keep all packages in devDependencies.
export default defineConfig({
  main: {
    build: { externalizeDeps: false },
  },
  preload: {
    // Sandboxed preload scripts must be a single CommonJS file.
    build: {
      externalizeDeps: false,
      isolatedEntries: true,
      rollupOptions: {
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    plugins: [react()],
  },
});
