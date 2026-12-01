import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const localeRoot = resolve(process.cwd(), 'src/i18n/locales');
const localeNamespaces = [
  'common',
  'setup',
  'wizard',
  'batch',
  'errors',
  'sms',
];

function localeDevAssets(): Plugin {
  return {
    name: 'shea-locale-dev-assets',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = (request.url ?? '').split('?')[0] ?? '';
        const match =
          /^\/i18n\/([a-z]{2,3})\/(common|setup|wizard|batch|errors|sms)\.json$/.exec(
            path,
          );
        if (!match) {
          next();
          return;
        }
        try {
          const filePath = resolve(localeRoot, match[1]!, `${match[2]}.json`);
          if (!filePath.startsWith(`${localeRoot}${sep}`)) {
            response.statusCode = 400;
            response.end();
            return;
          }
          const body = await readFile(filePath, 'utf8');
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.setHeader('Cache-Control', 'no-store');
          response.end(body);
        } catch {
          response.statusCode = 404;
          response.end();
        }
      });
    },
  };
}

function localeBuildAssets(): Plugin {
  return {
    name: 'shea-locale-build-assets',
    apply: 'build',
    async buildStart() {
      for (const language of await readdir(localeRoot, {
        withFileTypes: true,
      })) {
        if (!language.isDirectory() || !/^[a-z]{2,3}$/.test(language.name)) {
          continue;
        }
        for (const namespace of localeNamespaces) {
          const fileName = `${language.name}/${namespace}.json`;
          const source = await readFile(resolve(localeRoot, fileName));
          this.emitFile({
            type: 'asset',
            fileName: `i18n/${fileName}`,
            source,
          });
        }
      }
    },
  };
}

const englishPrecacheEntries = localeNamespaces.map((namespace) => {
  const file = resolve(localeRoot, 'en', `${namespace}.json`);
  const revision = createHash('sha256')
    .update(readFileSync(file))
    .digest('hex');
  return { url: `/i18n/en/${namespace}.json`, revision };
});

export default defineConfig({
  plugins: [
    react(),
    localeDevAssets(),
    localeBuildAssets(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Shea Batch Passport',
        short_name: 'Shea Passport',
        theme_color: '#17543a',
        background_color: '#f2f4f3',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/pwa-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json,woff2}'],
        globIgnores: ['**/i18n/**'],
        additionalManifestEntries: englishPrecacheEntries,
        navigateFallback: '/index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
