import { expect, test } from '@playwright/test'
import type { Recipe } from '../../src/domain/types'
import { createPlan, day, open, profile, saved, tab } from './helpers'

test('gout + thuần chay vẫn đủ 21 bữa chính, không món nào bị gắn nhãn không hợp', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile({ conditions: ['gout'], vegan: true }) })
  await createPlan(page)
  const { plan } = await saved(page)
  const meals = Object.values(plan).flatMap((d) => [d.sang, d.trua, d.toi])
  expect(meals).toHaveLength(21)
  expect(meals.every((m) => m.items.length > 0)).toBe(true)
  await expect(page.getByText(/Không thuần chay|không hợp người|quá 40%/)).toHaveCount(0)
})

test('bệnh thận: không tự tạo thực đơn, nói rõ lý do, không đưa mục tiêu chung', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile({ specialCare: true }) })
  await expect(page.getByText(/do bác sĩ chỉ định/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo thực đơn tuần' })).toHaveCount(0)
  await tab(page, 'Hồ sơ').click()
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toHaveCount(0)
})

test('hồ sơ quá ngặt: bữa trống có lý do, không báo thành công giả', async ({ page }) => {
  await open(page, 'thuc-don', {
    profile: profile({ vegan: true, conditions: ['tieu-duong'], avoidAllergens: ['dau-nanh', 'lua-mi', 'hat-cay', 'dau-phong', 'me'] }),
  })
  await createPlan(page)
  const { plan } = await saved(page)
  const blank = Object.values(plan).flatMap((d) => [d.sang, d.trua, d.toi]).filter((m) => m.items.length === 0)
  for (const meal of blank) expect(meal.emptyReason).toBeTruthy()
  if (blank.length > 0) await expect(page.getByText(blank[0]!.emptyReason!).first()).toBeVisible()
})

for (const width of [375, 320]) {
  test(`không tràn ngang ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await open(page, 'thuc-don', { profile: profile({ conditions: ['tieu-duong', 'huyet-ap', 'mo-mau'] }), fridge: { 'trung-ga': { grams: 580 }, 'gao-te': { grams: null } } })
    await createPlan(page)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBe(0)
    for (const path of ['mon-an', 'mon-an/pho-bo', 'mon-an/moi', 'tu-lanh', 'di-cho', 'ho-so']) {
      await page.goto(`/#/${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await overflow(), path).toBe(0)
    }
  })
}

test('tạo thực đơn dưới 1 giây khi CPU chậm 4 lần', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile({ conditions: ['tieu-duong', 'huyet-ap', 'mo-mau'] }) })
  await expect(page.getByRole('button', { name: 'Tạo thực đơn tuần' })).toBeVisible()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const elapsed = await page.evaluate(async () => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Tạo thực đơn tuần')!
    const start = performance.now()
    button.click()
    while (!document.querySelector('[data-day="2026-12-28"]')) await new Promise((done) => requestAnimationFrame(done))
    return performance.now() - start
  })
  expect(elapsed).toBeLessThan(1000)
})

test('dữ liệu cũ bị hỏng: app vẫn mở, báo cho người dùng và cho tải bản cũ', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('smart-meal-planner', '{hỏng'))
  await page.goto('/')
  await expect(page.getByText(/Dữ liệu cũ không đọc được/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tải bản cũ' })).toBeVisible()
})

test('để app mở qua nửa đêm thì "hôm nay" tự đổi', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() }, '2026-12-28T08:00:00+07:00')
  await createPlan(page)
  await expect(day(page, 'Thứ 2, 28/12').getByText('Hôm nay')).toBeVisible()
  await page.clock.fastForward('16:30:00')
  await expect(day(page, 'Thứ 3, 29/12').getByText('Hôm nay')).toBeVisible()
  await expect(day(page, 'Thứ 2, 28/12').getByText('Hôm nay')).toHaveCount(0)
})

test('một món hỏng trong dữ liệu đã lưu: phần còn lại vẫn nguyên, nói rõ mất gì, bản cũ tải về rồi nhập lại được', async ({ page }, info) => {
  const broken = { id: 'mon-dai', name: 'Món dài', role: 'man', slots: ['trua'], minutes: 5, items: [{ id: 'bun', g: 100 }], steps: ['x'.repeat(6000)] }
  await open(page, 'ho-so', { profile: profile(), customRecipes: [broken as Recipe] })
  await expect(page.getByText(/bị hỏng một phần: không đọc được 1 món của bạn/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải bản cũ' }).click()
  const file = info.outputPath('ban-cu.json')
  await (await download).saveAs(file)
  await page.getByLabel('Chọn file sao lưu').setInputFiles(file)
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Thay dữ liệu' })).toBeVisible()
})
