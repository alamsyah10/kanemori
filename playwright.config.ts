import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 35000,
  use: {
    baseURL: 'http://127.0.0.1:4198/kanemori/',
    launchOptions: { executablePath: process.env.CHROME_BIN },
  },
  webServer: {
    command: 'node scripts/serve.mjs --test',
    url: 'http://127.0.0.1:4198/kanemori/',
    reuseExistingServer: false,
  },
})
