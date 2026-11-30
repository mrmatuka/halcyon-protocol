import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/android-content',
  use: { baseURL: 'http://127.0.0.1:4175' },
  webServer: {
    command:
      'node --import tsx tools/prepare-android-books.ts && vite --mode android --host 127.0.0.1 --port 4175 --strictPort',
    env: { VITE_BOOK_CATALOG_URL: 'https://catalog.example.test/' },
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: false,
  },
});
