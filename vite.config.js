import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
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
