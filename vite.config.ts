import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// Where the game is served from, with a slash at both ends. The default is GitHub Pages; another host builds with GAME_BASE=/its/path/ npm run build
// (the manifest and the service worker follow it, so the game can be installed from there too).
declare const process: { env: Record<string, string | undefined> };
const BASE = process.env['GAME_BASE'] ?? '/SciFiArpg/';
if (!/^\/([\w.-]+\/)*$/.test(BASE)) throw new Error(`GAME_BASE must begin and end with a slash: ${BASE}`);

export default defineConfig({
  base: BASE,
  build: { target: 'es2022', sourcemap: false },
  // the page-generation flood-fill tests take 4-5 s alone on a 4-core box; 5 s (the default) fails them under load
  test: { environment: 'node', include: ['src/**/*.test.ts'], testTimeout: 20000 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['fonts/*.ttf', 'icon-192.png', 'icon-512.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,ttf,png,svg,json}'] },
      manifest: {
        name: 'Zgłoszenie',
        short_name: 'Zgłoszenie',
        description: 'Zgłoszenie nr 48213',
        lang: 'pl',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        start_url: BASE,
        scope: BASE,
        theme_color: '#f3ecd8',
        background_color: '#f3ecd8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
    }),
  ],
});
