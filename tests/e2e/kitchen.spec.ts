import { expect, test } from '@playwright/test'
import { emptyDay } from '../../src/domain/day'
import { open, profile, saved } from './helpers'

const lunch = (recipeId: string, portion = 1) => ({ '2026-12-28': { ...emptyDay(), trua: { items: [{ recipeId, portion }] } } })

test('tủ lạnh: nhập tên là xong, thêm lượng sau nếu muốn', async ({ page }) => {
  await open(page, 'tu-lanh', {})
  const entry = page.getByRole('combobox', { name: 'Thêm nguyên liệu đang có' })
  await entry.fill('trung')
  await expect(page.getByRole('option', { name: 'Trứng gà' })).toBeVisible()
  await entry.press('Enter')
  await expect(entry).toHaveValue('')
  await expect(entry).toBeFocused()
  await page.getByRole('button', { name: /^Trứng gà/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Trứng gà' })
  await sheet.getByLabel('Đang có').fill('6')
  await sheet.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('button', { name: 'Trứng gà, 6 quả' })).toBeVisible()
  expect((await saved(page)).fridge).toEqual({ 'trung-ga': { grams: 348 } })

  await page.getByRole('button', { name: /^Trứng gà/ }).click()
  await sheet.getByRole('button', { name: 'Hết rồi' }).click()
  expect((await saved(page)).fridge).toEqual({})
})

test('tủ lạnh: món thiếu 1–2 thứ ghi rõ thiếu gì, món không hợp chỉ hiện khi bật', async ({ page }) => {
  await open(page, 'tu-lanh', { profile: profile({ conditions: ['gout'] }), fridge: { 'gan-heo': { grams: null }, 'dau-hu': { grams: null }, 'nuoc-tuong': { grams: null } } })
  const almost = page.getByRole('region', { name: 'Thiếu 1–2 thứ' })
  await expect(almost.getByRole('link', { name: /Đậu hũ sốt cà chua/ })).toContainText('Thiếu cà chua')
  await expect(page.getByRole('link', { name: /Gan heo/ })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Hiện cả món không hợp với tôi' }).check()
  await almost.getByRole('button', { name: /^Xem thêm/ }).click()
  await expect(almost.getByRole('link', { name: /Gan heo/ })).toBeVisible()
})

test('tủ lạnh: sửa danh sách gia vị luôn có', async ({ page }) => {
  await open(page, 'tu-lanh', {})
  await page.getByRole('button', { name: /Gia vị luôn có/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Gia vị luôn có' })
  await sheet.getByRole('button', { name: 'Bỏ Hành tím' }).click()
  await sheet.getByRole('combobox', { name: 'Thêm thứ luôn có' }).fill('gao te')
  await sheet.getByRole('combobox', { name: 'Thêm thứ luôn có' }).press('Enter')
  const { staples } = await saved(page)
  expect(staples).not.toContain('hanh-tim')
  expect(staples).toContain('gao-te')
})

test('đi chợ: đánh dấu, kiểm lại, thêm mục, chép danh sách', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, 'di-cho', { plan: lunch('banh-mi-op-la'), fridge: { 'ca-chua': { grams: null } } })
  await expect(page.getByText('đã có, kiểm lại')).toBeVisible()
  await page.getByRole('button', { name: 'Cà chua hết rồi' }).click()
  await expect(page.getByText('đã có, kiểm lại')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Cà chua' })).toBeVisible()

  await page.getByLabel('Thêm thứ khác cần mua').fill('Giấy bạc')
  await page.getByLabel('Thêm thứ khác cần mua').press('Enter')
  await page.getByRole('checkbox', { name: 'Trứng gà' }).click()
  await expect(page.getByRole('checkbox', { name: 'Trứng gà', checked: true })).toBeVisible()
  expect((await saved(page)).fridge['trung-ga']).toEqual({ grams: 116 })

  await page.getByRole('button', { name: 'Chép danh sách' }).click()
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text).toContain('- Bánh mì: 1 ổ')
  expect(text).toContain('- Giấy bạc')
  expect(text).not.toContain('Trứng gà')
})

test('đi chợ: sửa giá thì tổng đổi theo', async ({ page }) => {
  await open(page, 'di-cho', { plan: lunch('trai-chuoi') })
  await expect(page.getByTestId('con-phai-mua')).toContainText('đ')
  await page.getByRole('button', { name: /^Chuối/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Chuối' })
  await sheet.getByLabel('Giá').fill('7.000')
  await sheet.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByTestId('con-phai-mua')).toHaveText('7.000đ')
  await page.getByRole('button', { name: /^Chuối/ }).click()
  await sheet.getByRole('button', { name: 'Dùng lại giá ước lượng' }).click()
  await expect(page.getByTestId('con-phai-mua')).not.toHaveText('7.000đ')
})

test('đi chợ khi chưa có thực đơn', async ({ page }) => {
  await open(page, 'di-cho', {})
  await expect(page.getByText('Chưa có gì phải mua')).toBeVisible()
})

test('đi chợ: đã nấu bằng đồ vừa mua thì không bỏ dấu được, và nói vì sao', async ({ page }) => {
  await open(page, 'di-cho', { plan: lunch('thit-rim-tieu') })
  await page.getByRole('checkbox', { name: 'Thịt heo nạc' }).click()
  await page.goto('/#/thuc-don')
  await page.getByRole('button', { name: 'Đã nấu' }).click()
  await page.goto('/#/di-cho')
  const bought = page.getByRole('checkbox', { name: 'Thịt heo nạc', checked: true })
  await bought.click()
  await expect(page.getByRole('status')).toContainText('không bỏ dấu được')
  await expect(bought).toBeVisible()
})

test('đi chợ hai tuần liền: danh sách tuần sau không lẫn đồ đã mua tuần trước', async ({ page }) => {
  await open(page, 'thuc-don', {
    profile: profile(), fridge: { 'thit-heo-nac': { grams: 50 } },
    plan: lunch('thit-rim-tieu'), bought: { 'thit-heo-nac': { units: 2, grams: 200, cost: 29000, on: '2026-12-28' }, 'ca-chua': { units: 0, grams: 0, cost: 0, on: '2026-12-28' } },
  }, '2027-01-03T20:00:00+07:00')
  await page.getByRole('button', { name: 'Tạo thực đơn tuần' }).click()
  await expect(page.getByRole('region', { name: 'Thứ 2, 4/1' })).toBeVisible()
  await page.goto('/#/di-cho')
  await expect(page.getByTestId('con-phai-mua')).toBeVisible()
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0)
  await expect(page.getByText('Đã mua')).toHaveCount(0)
})

test('giá gõ dấu phẩy vẫn hiểu là nghìn', async ({ page }) => {
  await open(page, 'di-cho', { plan: lunch('trai-chuoi') })
  await page.getByRole('button', { name: /^Chuối/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Chuối' })
  await sheet.getByLabel('Giá').fill('7,000')
  await sheet.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByTestId('con-phai-mua')).toHaveText('7.000đ')
})

test('xoá nguyên liệu tự thêm: hỏi lại, hoàn tác được, món và hồ sơ đang dùng nó vẫn ghi đúng tên', async ({ page }) => {
  await open(page, 'tu-lanh', {
    profile: profile({ avoidIngredients: ['nl-1'] }), fridge: { 'nl-1': { grams: 100 } },
    customIngredients: [{
      id: 'nl-1', name: 'Rau rừng', aisle: 'rau-cu', edible: 1, sell: { label: 'bó', grams: 200, price: 8000 }, nutrition: null,
      animal: false, allergens: [], purine: 'thap', source: 'Bạn tự thêm', custom: true,
    }],
    customRecipes: [{ id: 'mon-1', name: 'Rau rừng luộc', role: 'rau-canh', slots: ['trua'], minutes: 10, items: [{ id: 'nl-1', g: 100 }], steps: ['Luộc.'], custom: true }],
  })
  const chip = page.getByRole('button', { name: /^Rau rừng, / })
  const remove = async () => {
    await chip.click()
    await page.getByRole('dialog', { name: 'Rau rừng' }).getByRole('button', { name: 'Xoá nguyên liệu' }).click()
  }
  const confirm = page.getByRole('dialog', { name: 'Xoá Rau rừng?' })
  await remove()
  await confirm.getByRole('button', { name: 'Để lại' }).click()
  await page.getByRole('dialog', { name: 'Rau rừng' }).getByRole('button', { name: 'Đóng' }).click()
  await expect(chip).toBeVisible()

  await remove()
  await confirm.getByRole('button', { name: 'Xoá nguyên liệu' }).click()
  await expect(chip).toHaveCount(0)
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(chip).toBeVisible()

  await remove()
  await confirm.getByRole('button', { name: 'Xoá nguyên liệu' }).click()
  await page.getByRole('combobox', { name: 'Thêm nguyên liệu đang có' }).fill('rau rung')
  await expect(page.getByRole('option', { name: 'Rau rừng', exact: true })).toHaveCount(0)
  await page.goto('/#/mon-an/mon-1')
  await expect(page.getByRole('list', { name: 'Nguyên liệu' })).toContainText('Rau rừng')
  await page.goto('/#/ho-so')
  await expect(page.getByText(/tránh rau rừng/)).toBeVisible()
})
