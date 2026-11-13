import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Permite abrir la app desde el celular en la misma red Wi-Fi
    host: true,
    // Puerto fijo (el 5173 por defecto estaba ocupado)
    port: 5180,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
