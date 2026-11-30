import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '..',
  testMatch: ['**/tests/sofor-ekle.spec.ts', '**/e2e/operasyon*.spec.ts'],
  workers: 1,
  use: { baseURL: 'http://localhost:5173' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
})
