import { expect, test } from '@playwright/test'
import { createPlan, day, open, profile, tab } from './helpers'

test.use({ serviceWorkers: 'allow' })

test('tắt mạng, mở lại app vẫn dùng được', async ({ page, context }) => {
  const missing: string[] = []
  page.on('requestfailed', (request) => missing.push(request.url()))
  await open(page, 'thuc-don', { profile: profile() })
  // Bản offline đã tải xong. Từ lần mở sau, service worker phục vụ mọi file.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await page.reload()
  await createPlan(page)
  await expect(day(page, 'Thứ 2, 28/12')).toBeVisible()
  for (const name of ['Món ăn', 'Tủ lạnh', 'Đi chợ', 'Hồ sơ']) {
    await tab(page, name).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  expect(await page.evaluate(() => document.fonts.check('16px "Be Vietnam Pro"', 'Đậu hũ'))).toBe(true)
  expect(missing).toEqual([])
})
