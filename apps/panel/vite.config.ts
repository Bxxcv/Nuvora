import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: true, allowedHosts: true as const },
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
})
