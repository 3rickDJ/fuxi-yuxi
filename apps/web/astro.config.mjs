// @ts-check
import AstroPWA from '@vite-pwa/astro';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  output: 'static',
  vite: {
    build: {
      // Keep page scripts as external modules so pre-rendered HTML stays free of
      // progressive-disclosure help text (pinyin/gloss) until it is requested.
      assetsInlineLimit: 0,
    },
  },
  integrations: [
    AstroPWA({
      registerType: 'autoUpdate',
      experimental: { directoryAndTrailingSlashHandler: true },
      includeAssets: ['favicon.svg', 'favicon.ico', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: '复习预习',
        short_name: '复习预习',
        description: '用间隔重复复习和预习汉语课程的离线 PWA',
        lang: 'zh-CN',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#b91c1c',
        background_color: '#faf7f2',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Lesson audio is precached so a full session (including audio) works
        // offline after first load without streaming each mp3 online first.
        // Mirrored Lesson 17/18 audio is 8 files, 9,355,590 bytes total; the
        // largest (17-4.mp3) is 2,188,433 bytes, above Workbox's 2 MiB default.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}', 'audio/*.mp3'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true
      }
    })
  ]
});
