import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type Plugin } from 'vitest/config';

// As credenciais das nuvens ficam no navegador; a CSP impede que scripts de fora rodem na página.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "media-src 'self' blob:",
          // http://localhost permite testar com um Nextcloud local
          "connect-src 'self' https: http://localhost:*",
          "object-src 'none'",
          "base-uri 'none'",
        ].join('; '),
      },
    },
  ],
};

export default defineConfig({
  // Caminhos relativos: o build funciona em qualquer pasta de qualquer site.
  base: './',
  plugins: [
    svelte(),
    csp,
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      devOptions: { enabled: true, type: 'module' },
      manifest: {
        name: 'comumusik',
        short_name: 'comumusik',
        description: 'Suas músicas, de todas as suas nuvens',
        lang: 'pt-BR',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        background_color: '#14120f',
        theme_color: '#14120f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
