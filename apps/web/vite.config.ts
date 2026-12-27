import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'nuvora-icon.png', 'nuvora-icon-192.png', 'nuvora-icon-512.png'],
      manifest: {
        name: 'Nuvora POS',
        short_name: 'Nuvora',
        description: 'Nuvora POS — aplikasi kasir modern untuk UMKM Indonesia.',
        lang: 'id',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F4F6FA',
        theme_color: '#0C1B36',
        icons: [
          { src: '/nuvora-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/nuvora-icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/nuvora-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        mode: 'development',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\.(?:png|jpe?g|svg|gif|webp|woff2?)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'static-assets',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
})
