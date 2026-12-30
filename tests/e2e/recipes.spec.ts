import { expect, test } from '@playwright/test'
import { open, profile, saved, tab } from './helpers'

const list = 'mon-an'

test('tìm không dấu và lọc theo bữa, thuần chay, hợp với tôi', async ({ page }) => {
  await open(page, list, { profile: profile({ conditions: ['gout'] }) })
  const search = page.getByRole('searchbox', { name: 'Tìm món' })
  await search.fill('dau hu sot')
  await expect(page.getByRole('link', { name: /^Đậu hũ sốt cà chua/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Phở bò/ })).toHaveCount(0)

  await search.fill('gan heo')
  const liver = page.getByRole('link', { name: /^Gan heo/ })
  await expect(liver).toContainText('Nhiều purin')
  await page.getByRole('button', { name: 'Hợp với tôi' }).click()
  await expect(liver).toHaveCount(0)
  await expect(page.getByText('Không có món nào khớp')).toBeVisible()

  await page.getByRole('button', { name: 'Bỏ lọc' }).click()
  await page.getByRole('button', { name: 'Thuần chay' }).click()
  await page.getByRole('button', { name: 'Sáng', exact: true }).click()
  await expect(page.getByRole('link', { name: /^Phở chay/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Phở bò/ })).toHaveCount(0)
})

test('xem món rồi quay lại thì danh sách giữ nguyên bộ lọc và vị trí', async ({ page }) => {
  await open(page, list, {})
  await page.getByRole('button', { name: 'Tối', exact: true }).click()
  const dish = page.getByRole('link', { name: /^Canh rau ngót thịt bằm/ })
  await dish.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => window.scrollY)
  expect(before).toBeGreaterThan(300)
  await dish.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Canh rau ngót thịt bằm' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Tối', exact: true, pressed: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before)
})

test('đổi số phần thì định lượng, dinh dưỡng và giá đổi theo', async ({ page }) => {
  await open(page, `${list}/banh-mi-op-la`, {})
  const eggs = page.getByRole('list', { name: 'Nguyên liệu' }).getByRole('listitem').filter({ hasText: 'Trứng gà' })
  await expect(eggs).toContainText('2 quả')
  const kcal = page.getByRole('row', { name: /Năng lượng/ })
  const one = parseInt((await kcal.getByRole('cell').innerText()).replace('.', ''))
  await page.getByRole('button', { name: 'Thêm ¼ phần' }).click({ clickCount: 4 })
  await expect(page.getByText('2 phần')).toBeVisible()
  await expect(eggs).toContainText('4 quả')
  expect(parseInt((await kcal.getByRole('cell').innerText()).replace('.', ''))).toBeGreaterThan(one * 1.98)
})

test('người cao huyết áp thấy định lượng đã giảm mặn ngay trong công thức', async ({ page }) => {
  await open(page, `${list}/thit-rim-tieu`, { profile: profile({ conditions: ['huyet-ap'] }) })
  const sauce = page.getByRole('list', { name: 'Nguyên liệu' }).getByRole('listitem').filter({ hasText: 'Nước mắm' })
  await expect(sauce).toContainText('đã giảm mặn')
})

test('thêm món của mình với một nguyên liệu mới, sửa, xoá, khôi phục', async ({ page }) => {
  await open(page, list, { profile: profile() })
  await page.getByRole('link', { name: 'Thêm món', exact: true }).click()
  await page.getByLabel('Tên món').fill('Trứng chiên rau rừng')
  await page.getByLabel('Thời gian nấu').fill('10')
  const pick = page.getByRole('combobox', { name: 'Thêm nguyên liệu' })
  await pick.fill('trung ga')
  await pick.press('Enter')
  await page.getByLabel('Lượng Trứng gà').fill('2')
  await page.getByLabel('Đơn vị của Trứng gà').selectOption('quả')
  await pick.fill('Rau rừng')
  await page.getByRole('option', { name: /Tạo nguyên liệu mới/ }).click()
  const form = page.getByRole('dialog', { name: 'Nguyên liệu mới' })
  await form.getByRole('button', { name: 'Lưu nguyên liệu' }).click()
  await page.getByLabel('Lượng Rau rừng').fill('50')
  await page.getByLabel('Cách nấu').fill('Đánh trứng với rau.\nChiên vàng hai mặt.')
  await page.getByRole('button', { name: 'Lưu món' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Trứng chiên rau rừng' })).toBeVisible()
  await expect(page.getByText(/Thiếu dữ liệu/)).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Trứng gà' })).toContainText('2 quả')

  await page.getByRole('button', { name: 'Xoá món' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xoá món' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Món ăn' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Trứng chiên rau rừng/ })).toHaveCount(0)

  await page.goto('/#/mon-an/pho-bo/sua')
  await page.getByLabel('Tên món').fill('Phở nhà mình')
  await page.getByRole('button', { name: 'Lưu món' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Phở nhà mình' })).toBeVisible()
  await page.getByRole('button', { name: 'Khôi phục bản gốc' }).click()
  const confirm = page.getByRole('dialog')
  await confirm.getByRole('button', { name: 'Giữ bản của tôi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Phở nhà mình' })).toBeVisible()
  await page.getByRole('button', { name: 'Khôi phục bản gốc' }).click()
  await confirm.getByRole('button', { name: 'Khôi phục', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Phở bò' })).toBeVisible()
  expect((await saved(page)).customRecipes.map((r) => r.id)).not.toContain('pho-bo')
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Phở nhà mình' })).toBeVisible()
})

test('món không hợp hồ sơ: cảnh báo lý do trước khi thêm nhưng vẫn cho thêm', async ({ page }) => {
  await open(page, `${list}/gan-xao-hanh`, { profile: profile({ conditions: ['gout'] }) })
  await expect(page.getByText(/Nhiều purin/)).toBeVisible()
  await page.getByRole('button', { name: 'Thêm vào thực đơn' }).click()
  const add = page.getByRole('dialog', { name: 'Thêm vào thực đơn' })
  await expect(add.getByText(/Nhiều purin/)).toBeVisible()
  await add.getByRole('button', { name: 'Vẫn thêm món' }).click()
  await expect(add).toBeHidden()
  const plan = Object.values((await saved(page)).plan)
  expect(plan.flatMap((d) => Object.values(d)).flatMap((m) => m.items).map((i) => i.recipeId)).toEqual(['gan-xao-hanh'])
})

test('địa chỉ món không tồn tại', async ({ page }) => {
  await open(page, `${list}/khong-co`, {})
  await expect(page.getByText('Không tìm thấy món này')).toBeVisible()
})

test('thêm món của mình: nút nằm ngay đầu trang, không phải cuộn hết danh sách', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await open(page, list, {})
  await expect(page.getByRole('link', { name: 'Thêm món', exact: true })).toBeInViewport()
})

test('đang viết món mà sang trang khác rồi quay lại thì còn nguyên, bỏ đi viết lại được', async ({ page }) => {
  await open(page, `${list}/moi`, {})
  await page.getByLabel('Tên món').fill('Canh của mẹ')
  await page.getByLabel('Cách nấu').fill('Đun nước.')
  await tab(page, 'Tủ lạnh').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tủ lạnh' })).toBeVisible()
  await page.goto(`/#/${list}/moi`)
  await expect(page.getByLabel('Tên món')).toHaveValue('Canh của mẹ')
  await expect(page.getByLabel('Cách nấu')).toHaveValue('Đun nước.')
  await page.getByRole('button', { name: 'Viết lại từ đầu' }).click()
  await expect(page.getByLabel('Tên món')).toHaveValue('')
  await tab(page, 'Tủ lạnh').click()
  await page.goto(`/#/${list}/moi`)
  await expect(page.getByLabel('Tên món')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Viết lại từ đầu' })).toHaveCount(0)
})

test('đang tạo nguyên liệu mà lỡ chạm ra ngoài thì không mất những gì đã gõ', async ({ page }) => {
  await open(page, `${list}/moi`, {})
  await page.getByRole('combobox', { name: 'Thêm nguyên liệu' }).fill('Rau rừng')
  await page.getByRole('option', { name: /Tạo nguyên liệu mới/ }).click()
  const form = page.getByRole('dialog', { name: 'Nguyên liệu mới' })
  await form.getByLabel('Giá mỗi đơn vị bán').fill('12.000')
  await page.mouse.click(4, 4)
  await expect(form.getByLabel('Giá mỗi đơn vị bán')).toHaveValue('12.000')
  await form.getByRole('button', { name: 'Đóng' }).click()
  await expect(form).toBeHidden()
})

test('món quá mốc 40%: nói rõ đó là quy ước của app', async ({ page }) => {
  await open(page, `${list}/suon-ram`, { profile: profile({ conditions: ['mo-mau'] }) })
  await expect(page.getByText(/quá 40% mức cả ngày của bạn/)).toBeVisible()
  await expect(page.getByText(/quy ước của app.*không phải ngưỡng y khoa/)).toBeVisible()
})
