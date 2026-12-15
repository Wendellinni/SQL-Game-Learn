import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves the app at /SQL-Game-Learn/.
  base: '/SQL-Game-Learn/',
  plugins: [react()],
  // PGlite ships its own WebAssembly and data files; don't pre-bundle it.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  worker: { format: 'es' },
})
