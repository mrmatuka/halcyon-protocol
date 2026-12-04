/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_APP_BASE ?? '/',
  build: {
    manifest: 'asset-manifest.json',
    // A könyvek képei (kis SVG-k is) külön fájlok maradnak: beágyazva a belépő csomagot hizlalnák.
    assetsInlineLimit: (file: string) =>
      file.replaceAll('\\', '/').includes('/adventures/') ? false : undefined,
  },
  plugins: [react()],
  resolve: {
    alias:
      mode === 'android'
        ? [
            {
              find: './catalogSources',
              replacement: fileURLToPath(
                new URL('./src/platform/.androidCatalogSources.ts', import.meta.url),
              ),
            },
          ]
        : [],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
  },
}));
