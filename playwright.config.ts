import { defineConfig, devices } from '@playwright/test'

const PORT = 4317

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 6,
  reporter: 'list',
  timeout: 15_000,
  expect: { timeout: 4_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    // Riêng offline.spec.ts bật lại.
    serviceWorkers: 'block',
    actionTimeout: 4_000,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'dien-thoai', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
    { name: 'may-tinh', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testMatch: /flow\.spec\.ts/ },
  ],
  webServer: {
    // --bypass-lock: vẫn chạy được test khi đang mở `pnpm preview` ở cổng khác.
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort --bypass-lock`,
    port: PORT,
    reuseExistingServer: false,
  },
})
