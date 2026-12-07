import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const demoMarket = fileURLToPath(new URL('./src/demo/market.js', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  // served from https://mukeshsingh1234.github.io/nivesh-paper-trading/ on GitHub Pages
  base: process.env.GITHUB_PAGES ? '/nivesh-paper-trading/' : '/',
  plugins: [
    react(),
    {
      // The browser demo (src/demo/backend.js) reuses server/actions.js; give it the
      // in-browser market instead of the SQLite one.
      name: 'demo-market',
      // not in tests: the server tests need the real SQLite market
      apply: () => !process.env.VITEST,
      enforce: 'pre',
      resolveId(source, importer) {
        if (source === './market.js' && importer?.replace(/\\/g, '/').endsWith('/server/actions.js')) return demoMarket
      },
    },
  ],
  server: {
    // In development the API runs separately (npm run dev starts both).
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: false },
    },
  },
  test: {
    // Server tests use a fresh in-memory database each run.
    env: { DB_PATH: ':memory:' },
  },
})
