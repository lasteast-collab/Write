import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Single self-contained HTML file: works offline, double-click to open, easy to wrap in Electron/Tauri.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 6000, target: 'es2022' },
})
