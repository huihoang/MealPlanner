import { readFile, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { open, profile, saved, tab } from './helpers'

test('bỏ qua hồ sơ thì vẫn dùng được món, tủ lạnh, đi chợ, chỉ không tự tạo thực đơn', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Để sau' }).click()
  await expect(page.getByRole('heading', { name: 'Thực đơn', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo thực đơn tuần' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Nhập hồ sơ' })).toBeVisible()
  await tab(page, 'Món ăn').click()
  await page.getByRole('link', { name: /^Phở bò/ }).click()
  await expect(page.getByRole('heading', { name: 'Phở bò', level: 1 })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Phở bò', level: 1 })).toBeVisible()
})

test('nhập sai thì lỗi hiện ngay dưới ô, chưa lưu', async ({ page }) => {
  await open(page, 'ho-so', {})
  await page.getByLabel('Năm sinh').fill('90')
  await page.getByLabel('Chiều cao').fill('1,65')
  await page.getByLabel('Cân nặng').fill('abc')
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByLabel('Năm sinh')).toHaveAccessibleDescription(/4 số/)
  await expect(page.getByLabel('Chiều cao')).toHaveAccessibleDescription(/165/)
  await expect(page.getByLabel('Cân nặng')).toHaveAccessibleDescription(/kg/)
  await expect(page.getByLabel('Năm sinh')).toBeFocused()
  expect((await saved(page)).profile).toBeNull()
})

test('mục tiêu không phù hợp bị chặn, kèm lý do', async ({ page }) => {
  await open(page, 'ho-so', { profile: profile({ weightKg: 48 }) })
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await expect(page.getByRole('radio', { name: 'Giảm cân' })).toBeDisabled()
  await expect(page.getByText(/BMI của bạn là 16,6/)).toBeVisible()
})

test('tránh nhóm dị ứng và từng nguyên liệu', async ({ page }) => {
  await open(page, 'ho-so', { profile: profile() })
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await page.getByRole('checkbox', { name: 'Tôm cua' }).check()
  const more = page.getByRole('combobox', { name: 'Nguyên liệu khác cần tránh' })
  await more.fill('ca tim')
  await more.press('Enter')
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()
  expect((await saved(page)).profile).toMatchObject({ avoidAllergens: ['tom-cua'], avoidIngredients: ['ca-tim'] })
})

test('nhóm dị ứng nói rõ không gồm dừa và yến mạch, thêm được ngay ở ô dưới', async ({ page }) => {
  await open(page, 'ho-so', { profile: profile() })
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  const groups = page.getByRole('group', { name: 'Nhóm cần tránh vì dị ứng' })
  await expect(groups).toContainText('Hạt cây không gồm dừa, lúa mì không gồm yến mạch')
  const more = page.getByRole('combobox', { name: 'Nguyên liệu khác cần tránh' })
  for (const name of ['yen mach', 'cot dua']) {
    await more.fill(name)
    await more.press('Enter')
  }
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()
  expect((await saved(page)).profile).toMatchObject({ avoidIngredients: ['yen-mach', 'nuoc-cot-dua'] })
})

test('mỗi mục tiêu có giải thích và nguồn, luôn có dòng nhắc tham khảo', async ({ page }) => {
  await open(page, 'ho-so', { profile: profile({ conditions: ['gout'], vegan: true }) })
  await expect(page.getByText('Thông tin tham khảo, không thay chỉ định của bác sĩ.')).toBeVisible()
  await expect(page.getByText('Quy ước của app, theo hướng hạn chế thịt cá')).toBeVisible()
  await expect(page.getByText(/vitamin B12/)).toBeVisible()
})

test('bảng mục tiêu: trình đọc màn hình ghép được tên với con số', async ({ page }) => {
  await open(page, 'ho-so', { profile: profile() })
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()
  // HTML chỉ cho một lớp div giữa dl và dt, dd. Lồng thêm lớp nữa thì mất liên kết.
  const names = await page.locator('dl dt').count()
  expect(names).toBeGreaterThan(4)
  await expect(page.locator('dl > div > dt')).toHaveCount(names)
  await expect(page.locator('dl > div > dd')).toHaveCount(names * 3)
})

test('sao lưu ra file, nhập lại trên máy khác', async ({ page, browser }, info) => {
  await open(page, 'ho-so', { profile: profile(), fridge: { 'trung-ga': { grams: 348 } } })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải file sao lưu' }).click()
  const file = info.outputPath('sao-luu.json')
  await (await download).saveAs(file)
  expect((await download).suggestedFilename()).toBe('thuc-don-sao-luu-2026-12-28.json')
  expect(JSON.parse(await readFile(file, 'utf8')).app).toBe('smart-meal-planner')

  const other = await (await browser.newContext()).newPage()
  await open(other, 'ho-so', {})
  await other.getByLabel('Chọn file sao lưu').setInputFiles(file)
  await other.getByRole('dialog').getByRole('button', { name: 'Thay dữ liệu' }).click()
  await expect(other.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()
  expect((await saved(other)).fridge).toEqual({ 'trung-ga': { grams: 348 } })
  await other.context().close()
})

test('nhập file không đúng thì báo lỗi, dữ liệu giữ nguyên', async ({ page }, info) => {
  await open(page, 'ho-so', { profile: profile() })
  const file = info.outputPath('la.json')
  await writeFile(file, '{"todos":[]}')
  await page.getByLabel('Chọn file sao lưu').setInputFiles(file)
  await expect(page.getByRole('alert')).toContainText('không phải file sao lưu')
  expect((await saved(page)).profile).toEqual(profile())
})

test('đổi máy: màn hình chào nhập được file sao lưu, khỏi khai lại hồ sơ', async ({ page, browser }, info) => {
  await open(page, 'ho-so', { profile: profile(), fridge: { 'trung-ga': { grams: 348 } } })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải file sao lưu' }).click()
  const file = info.outputPath('sao-luu.json')
  await (await download).saveAs(file)

  const other = await (await browser.newContext()).newPage()
  await open(other)
  await expect(other.getByRole('button', { name: 'Để sau' })).toBeVisible()
  await other.getByLabel('Chọn file sao lưu').setInputFiles(file)
  await other.getByRole('dialog').getByRole('button', { name: 'Thay dữ liệu' }).click()
  await expect(other.getByRole('heading', { name: 'Thực đơn', level: 1 })).toBeVisible()
  await expect(tab(other, 'Đi chợ')).toBeVisible()
  expect((await saved(other)).profile).toEqual(profile())
  await other.context().close()
})

test('file sao lưu hỏng một phần: nói rõ phần sẽ bị bỏ trước khi thay', async ({ page }, info) => {
  await open(page, 'ho-so', { profile: profile() })
  const file = info.outputPath('hong-mot-phan.json')
  const data = { ...(await saved(page)), fridge: { 'trung-ga': { grams: 348 }, 'dau-hu': { grams: 'nhiều' } } }
  await writeFile(file, JSON.stringify({ app: 'smart-meal-planner', version: 1, data }))
  await page.getByLabel('Chọn file sao lưu').setInputFiles(file)
  const confirm = page.getByRole('dialog')
  await expect(confirm.getByText(/1 thứ trong tủ lạnh/)).toBeVisible()
  await confirm.getByRole('button', { name: 'Thay dữ liệu' }).click()
  await expect.poll(async () => (await saved(page)).fridge).toEqual({ 'trung-ga': { grams: 348 } })
})

test('đang sửa hồ sơ mà sang trang khác rồi quay lại thì còn nguyên phần đang sửa', async ({ page }) => {
  await open(page, 'ho-so', { profile: profile() })
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await page.getByLabel('Cân nặng').fill('70')
  await tab(page, 'Món ăn').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Món ăn' })).toBeVisible()
  await tab(page, 'Hồ sơ').click()
  await expect(page.getByLabel('Cân nặng')).toHaveValue('70')
  await expect(page.getByText(/chưa lưu/)).toBeVisible()
  await page.getByRole('button', { name: 'Huỷ' }).click()
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await expect(page.getByLabel('Cân nặng')).toHaveValue('65')
  expect((await saved(page)).profile!.weightKg).toBe(65)
})

test('đang điền dở hồ sơ mà nhập file sao lưu thì hiện hồ sơ trong file, bỏ phần điền dở', async ({ page }, info) => {
  await open(page, 'ho-so', {})
  await page.getByLabel('Cân nặng').fill('99')
  await tab(page, 'Món ăn').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Món ăn' })).toBeVisible()
  await tab(page, 'Hồ sơ').click()
  await expect(page.getByLabel('Cân nặng')).toHaveValue('99')
  const file = info.outputPath('ho-so.json')
  await writeFile(file, JSON.stringify({ app: 'smart-meal-planner', version: 1, data: { ...(await saved(page)), profile: profile() } }))
  await page.getByLabel('Chọn file sao lưu').setInputFiles(file)
  await page.getByRole('dialog').getByRole('button', { name: 'Thay dữ liệu' }).click()
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await expect(page.getByLabel('Cân nặng')).toHaveValue('65')
})
