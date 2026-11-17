import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Django backend runs on :8000 in development. Proxying /api through
// Vite keeps everything same-origin, so no CORS setup is needed and the
// Swagger "Try it out" button works from inside the dashboard.
const API_TARGET = process.env.VITE_API_TARGET ?? 'http://127.0.0.1:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
    },
  },
})
