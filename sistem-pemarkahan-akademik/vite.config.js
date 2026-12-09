import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Sistem Pemarkahan Akademik — Genius Digital
// base './' + hash routing => boleh dihoskan di mana-mana (Firebase Hosting, GitHub Pages, subfolder).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'Sistem Pemarkahan Akademik',
        short_name: 'Pemarkahan',
        description: 'Pemarkahan peperiksaan & Tahap Penguasaan (TP) mengikut KPM — sekolah rendah & menengah.',
        lang: 'ms',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#2a1519',
        theme_color: '#7d1f46',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true
      }
    })
  ],
  build: {
    // Sasaran luas supaya berfungsi pada iPhone/iPad lama, Android, Smart TV & PC.
    target: ['es2020', 'chrome87', 'safari14', 'firefox78', 'edge88'],
    chunkSizeWarningLimit: 2500,
    sourcemap: false
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'test/**/*.test.js']
  }
});
