import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Los componentes se mantienen en .js para coincidir con la entrega solicitada.
  oxc: {
    jsx: true,
  },
  server: {
    // En desarrollo, /api se redirige al API Gateway (mismo origen para el navegador)
    proxy: {
      '/api': { target: process.env.VITE_GATEWAY_URL || 'http://localhost:8000', changeOrigin: true },
    },
  },
})
