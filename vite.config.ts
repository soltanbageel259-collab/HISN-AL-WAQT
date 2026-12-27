import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'bismillah.svg',
          'fonts/AmiriQuran.woff2',
          'fonts/UthmanicHafs1Ver18.woff2',
          'fonts/sura_names.woff2',
          'fonts/qpc-v2/p1.woff2',
          'fonts/qpc-v2/p2.woff2',
          'data/quran.json',
          'data/quran-en.json',
          'data/reciters.json',
          'data/hisn-adhkar.json',
          'data/albitaqat.json',
          'data/names-of-allah.json',
          'data/qpc-v2-pages-init.json',
        ],
        manifest: {
          id: '/',
          name: 'حِصْنُ الوَقْت | HISN AL-WAQT',
          short_name: 'حصن الوقت',
          description:
            'Your Complete Offline-First Islamic Companion: Prayer Times, Complete Holy Quran, Recitations, Authentic Adhkar, Tasbeeh Audio, and Smart TV Display.',
          theme_color: '#0D3B2E',
          background_color: '#0D3B2E',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,json,mp3,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/(raw\.githubusercontent\.com\/quran\/quran\.com-frontend-next\/.*\/public\/fonts\/quran\/hafs\/v2\/woff2\/|verses\.quran\.foundation\/fonts\/quran\/hafs\/v2\/woff2\/).*\.woff2$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'qpc-v2-mushaf-fonts',
                expiration: {
                  maxEntries: 620,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/api\.quran\.com\/api\/v4\/verses\/by_page\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'qpc-v2-page-layouts',
                expiration: {
                  maxEntries: 620,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/raw\.githubusercontent\.com\/rn0x\/Adhkar-json\/main\/audio\/.*\.mp3$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'hisn-adhkar-audio-cache',
                expiration: {
                  maxEntries: 350,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/everyayah\.com\/data\/.*\.mp3$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'everyayah-ayah-cache',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/archive\.org\/download\/.*\.mp3$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'albitaqat-audio-cache',
                expiration: {
                  maxEntries: 130,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
