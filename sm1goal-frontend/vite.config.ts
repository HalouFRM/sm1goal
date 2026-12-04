import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  devtools: false,
  plugins: [react(), tailwindcss()],
  // Share only the dependency-free estimator; do not expose backend files in dev.
  server: { fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../sm1goal-backend/src/lib/workoutEnergy.ts', import.meta.url))] } },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
