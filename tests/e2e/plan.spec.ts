import { expect, test } from '@playwright/test'
import { dateRange } from '../../src/domain/dates'
import { emptyDay } from '../../src/domain/day'
import { createPlan, day, dishes, open, profile, saved, tab } from './helpers'

const MONDAY = 'Thứ 2, 28/12'

test('sau 9 giờ thì thực đơn mặc định bắt đầu từ ngày mai, và đổi được', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() }, '2026-12-28T10:00:00+07:00')
  const start = page.getByLabel('Bắt đầu từ')
  await expect(start.locator('option:checked')).toHaveText('Ngày mai, 29/12')
  await start.selectOption({ label: 'Thứ 4, 30/12' })
  await page.getByRole('button', { name: 'Tạo thực đơn tuần' }).click()
  await expect(day(page, 'Thứ 4, 30/12')).toBeVisible()
  expect(Object.keys((await saved(page)).plan)).toHaveLength(7)
  expect(Object.keys((await saved(page)).plan)[0]).toBe('2026-12-30')
})

test('tạo lại phải xác nhận, giữ bữa đã nấu', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() })
  await createPlan(page)
  const breakfast = day(page, MONDAY).getByRole('group', { name: 'Sáng' })
  await breakfast.getByRole('button', { name: 'Đã nấu' }).click()
  const kept = await dishes(breakfast)
  const before = (await saved(page)).plan

  await page.getByRole('button', { name: 'Tạo lại' }).click()
  const confirm = page.getByRole('dialog', { name: 'Tạo lại thực đơn' })
  await expect(confirm).toContainText('giữ nguyên 1 bữa đã nấu')
  await confirm.getByRole('button', { name: 'Để nguyên' }).click()
  expect((await saved(page)).plan).toEqual(before)

  await page.getByRole('button', { name: 'Tạo lại' }).click()
  await confirm.getByRole('button', { name: 'Thay thực đơn' }).click()
  await expect(confirm).toBeHidden()
  expect(await dishes(breakfast)).toEqual(kept)
  expect((await saved(page)).plan).not.toEqual(before)
})

test('đổi khẩu phần và bỏ món thì tổng của ngày đổi theo', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() })
  await createPlan(page)
  const monday = day(page, MONDAY)
  const kcal = () => monday.getByTestId('kcal').innerText()
  const before = await kcal()
  const row = monday.getByRole('group', { name: 'Trưa' }).getByRole('listitem').first()
  await row.getByRole('button', { name: /^Đổi/ }).click()
  const sheet = page.getByRole('dialog', { name: /^Đổi/ })
  await sheet.getByRole('button', { name: 'Thêm ¼ phần' }).click()
  await sheet.getByRole('button', { name: 'Đóng' }).click()
  await expect.poll(kcal).not.toBe(before)

  const count = await monday.getByRole('group', { name: 'Trưa' }).getByRole('listitem').count()
  await row.getByRole('button', { name: /^Đổi/ }).click()
  await sheet.getByRole('button', { name: 'Bỏ món này' }).click()
  await expect(monday.getByRole('group', { name: 'Trưa' }).getByRole('listitem')).toHaveCount(count - 1)
})

test('thêm món bằng tay vào một bữa, món không hợp thì cảnh báo', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile({ vegan: true }) })
  await createPlan(page)
  const dinner = day(page, MONDAY).getByRole('group', { name: 'Tối' })
  await dinner.getByRole('button', { name: 'Thêm món vào bữa tối' }).click()
  const sheet = page.getByRole('dialog', { name: 'Thêm món vào bữa tối' })
  await sheet.getByRole('searchbox').fill('pho bo')
  await sheet.getByRole('button', { name: /^Phở bò/ }).click()
  await expect(sheet.getByText(/Không thuần chay/).first()).toBeVisible()
  await sheet.getByRole('button', { name: 'Vẫn thêm món' }).click()
  await expect(dinner.getByRole('listitem').filter({ hasText: 'Phở bò' })).toContainText('Không thuần chay')
})

test('đã nấu thì trừ tủ lạnh, bấm lại thì trả về', async ({ page }) => {
  await open(page, 'thuc-don', {
    fridge: { 'thit-bo': { grams: 300 } },
    plan: { '2026-12-28': { ...emptyDay(), trua: { items: [{ recipeId: 'pho-bo', portion: 1 }] } } },
  })
  const cooked = day(page, MONDAY).getByRole('group', { name: 'Trưa' }).getByRole('button', { name: 'Đã nấu' })
  await cooked.click()
  await expect.poll(async () => Math.round((await saved(page)).fridge['thit-bo']!.grams!)).toBe(218)
  await cooked.click()
  await expect.poll(async () => Math.round((await saved(page)).fridge['thit-bo']!.grams!)).toBe(300)
})

test('đổi hồ sơ: đánh dấu món không còn hợp và mời tạo lại', async ({ page }) => {
  await open(page, 'thuc-don', {
    profile: profile({ conditions: ['gout'] }),
    plan: { '2026-12-28': { ...emptyDay(), trua: { items: [{ recipeId: 'gan-xao-hanh', portion: 1 }, { recipeId: 'com-trang', portion: 1 }] } } },
  })
  await expect(page.getByText('1 món không hợp hồ sơ của bạn')).toBeVisible()
  await expect(day(page, MONDAY).getByRole('listitem').filter({ hasText: 'Gan heo' })).toContainText('Nhiều purin')
})

test('xem tuần trước và bữa đã qua mà chưa nấu thì mờ, không còn nút sửa', async ({ page }) => {
  const old = { ...emptyDay(), trua: { items: [{ recipeId: 'pho-bo', portion: 1 }] } }
  await open(page, 'thuc-don', { profile: profile(), plan: { '2026-12-25': old } })
  await page.getByRole('button', { name: '7 ngày trước' }).click()
  const friday = day(page, 'Thứ 6, 25/12')
  await expect(friday.getByRole('link', { name: /Phở bò/ })).toBeVisible()
  await expect(friday.getByText('Đã qua, chưa đánh dấu nấu')).toBeVisible()
  await expect(friday.getByRole('button', { name: /^Đổi/ })).toHaveCount(0)
})

test('chi tiết dinh dưỡng của ngày có đủ số thực tế và mức nên đạt', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile({ conditions: ['tieu-duong', 'mo-mau'] }) })
  await createPlan(page)
  await day(page, MONDAY).getByRole('button', { name: 'Chi tiết dinh dưỡng' }).click()
  const sheet = page.getByRole('dialog', { name: 'Dinh dưỡng Thứ 2, 28/12' })
  for (const name of ['Năng lượng', 'Đạm', 'Tinh bột đường', 'Chất béo', 'Chất xơ', 'Muối (natri)', 'Đường thêm vào', 'Béo bão hoà']) {
    await expect(sheet.getByRole('meter', { name })).toBeVisible()
  }
})

const meals = (recipeId: string, portion: number) => ({ items: [{ recipeId, portion }] })

test('khai bệnh thận khi đang có thực đơn: Thực đơn và Đi chợ đều nói rõ, bỏ được các bữa cũ và hoàn tác', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() })
  await createPlan(page)
  await tab(page, 'Hồ sơ').click()
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await page.getByRole('checkbox', { name: /Tôi có bệnh thận/ }).check()
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()

  for (const name of ['Đi chợ', 'Thực đơn']) {
    await tab(page, name).click()
    await expect(page.getByText(/do bác sĩ chỉ định/)).toBeVisible()
    await expect(page.getByText(/App không xét được những bữa này/)).toBeVisible()
  }
  await page.getByRole('button', { name: /^Bỏ \d+ bữa chưa nấu$/ }).click()
  expect((await saved(page)).plan).toEqual({})
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  expect(Object.keys((await saved(page)).plan)).toHaveLength(7)
})

test('khai tiểu đường giữa tuần: từng món vẫn hợp nhưng cả ngày vượt mức thì phải nói và mời tạo lại', async ({ page }) => {
  // Mỗi bữa 2,5 bát cơm, khoảng 104 g bột đường. Cả ngày 313 g, quá mức 299 g.
  const rice = { ...emptyDay(), sang: meals('com-trang', 2.5), trua: meals('com-trang', 2.5), toi: meals('com-trang', 2.5) }
  await open(page, 'ho-so', { profile: profile(), plan: { '2026-12-28': rice, '2026-12-29': rice } })
  await page.getByRole('button', { name: 'Sửa hồ sơ' }).click()
  await page.getByRole('checkbox', { name: 'Tiểu đường type 2' }).check()
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByText('2 ngày vượt mức dành cho bệnh của bạn')).toBeVisible()
  await page.getByRole('link', { name: 'Mở thực đơn' }).click()
  await expect(page.getByText('2 ngày vượt mức dành cho bệnh của bạn')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thứ 2, 28/12, vượt giới hạn' })).toBeVisible()
  await page.getByRole('button', { name: 'Tạo lại thực đơn' }).click()
  await page.getByRole('dialog', { name: 'Tạo lại thực đơn' }).getByRole('button', { name: 'Thay thực đơn' }).click()
  await expect(page.getByText(/vượt mức dành cho bệnh/)).toHaveCount(0)
})

test('để màn hình tạo thực đơn mở qua nửa đêm: ngày bắt đầu tự đổi theo', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() }, '2026-12-28T08:00:00+07:00')
  await page.getByLabel('Bắt đầu từ').selectOption({ label: 'Hôm nay, 28/12' })
  await page.clock.fastForward('23:00:00')
  await expect(page.getByLabel('Bắt đầu từ').locator('option:checked')).toHaveText('Hôm nay, 29/12')
  await page.getByRole('button', { name: 'Tạo thực đơn tuần' }).click()
  await expect(day(page, 'Thứ 3, 29/12')).toBeVisible()
  expect(Object.keys((await saved(page)).plan)[0]).toBe('2026-12-29')
})

test('đánh dấu đã nấu khi tủ trống thì không nói là đã trừ tủ lạnh', async ({ page }) => {
  await open(page, 'thuc-don', { plan: { '2026-12-28': { ...emptyDay(), trua: meals('pho-bo', 1) } } })
  const cooked = day(page, MONDAY).getByRole('group', { name: 'Trưa' }).getByRole('button', { name: 'Đã nấu' })
  await cooked.click()
  await expect(page.getByRole('status')).toContainText('Tủ lạnh không có gì để trừ')
  await cooked.click()
  await expect(page.getByRole('status')).toContainText('Đã bỏ dấu')
})

test('bấm vào món ra công thức: vùng bấm đủ to cho ngón tay', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await open(page, 'thuc-don', { profile: profile() })
  await createPlan(page)
  for (const link of await day(page, MONDAY).getByRole('listitem').getByRole('link').all()) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
})

test('tiền cả tuần ghi rõ là tính theo lượng dùng', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile() })
  await createPlan(page)
  await expect(page.getByText(/^7 ngày: .*đ theo lượng dùng/)).toBeVisible()
})

test('món có nguyên liệu chưa rõ nhóm dị ứng: người dị ứng phải xác nhận trước khi thêm, và không nằm trong "Hợp với tôi"', async ({ page }) => {
  await open(page, 'thuc-don', {
    profile: profile({ avoidAllergens: ['tom-cua'] }),
    customIngredients: [{
      id: 'nl-1', name: 'Mắm nhà làm', aisle: 'gia-vi', edible: 1, sell: { label: 'hũ', grams: 200, price: 20000 }, nutrition: null,
      animal: null, allergens: null, purine: null, source: 'Bạn tự thêm', custom: true,
    }],
    customRecipes: [{ id: 'mon-1', name: 'Bún mắm nhà làm', role: 'du-bua', slots: ['trua'], minutes: 10, items: [{ id: 'bun', g: 200 }, { id: 'nl-1', g: 20 }], steps: ['Trộn.'], custom: true }],
    plan: { '2026-12-28': { ...emptyDay(), sang: meals('pho-ga', 1) } },
  })
  await day(page, MONDAY).getByRole('button', { name: 'Thêm món vào bữa trưa' }).click()
  const sheet = page.getByRole('dialog', { name: 'Thêm món vào bữa trưa' })
  await sheet.getByRole('searchbox').fill('bun mam')
  await sheet.getByRole('button', { name: /^Bún mắm nhà làm/ }).click()
  await expect(sheet.getByText(/Thiếu dữ liệu của Mắm nhà làm/)).toBeVisible()
  await sheet.getByRole('button', { name: 'Vẫn thêm món' }).click()
  await expect(day(page, MONDAY).getByRole('link', { name: /Bún mắm nhà làm/ })).toBeVisible()

  await tab(page, 'Món ăn').click()
  await page.getByRole('searchbox', { name: 'Tìm món' }).fill('bun mam')
  await expect(page.getByRole('link', { name: /^Bún mắm nhà làm/ })).toBeVisible()
  await page.getByRole('button', { name: 'Hợp với tôi' }).click()
  await expect(page.getByRole('link', { name: /^Bún mắm nhà làm/ })).toHaveCount(0)
})

/** Tuần đã chạy được hai ngày: thứ 7, 26/12 tới thứ 6, 1/1. */
const midWeek = () => Object.fromEntries(dateRange('2026-12-26', 7).map((date) => [date, { ...emptyDay(), sang: meals('pho-bo', 1), trua: meals('bun-thit-nuong', 1), toi: meals('bun-bo-xao', 1) }]))

test('mở app giữa tuần thì hôm nay nằm ngay đầu màn hình', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile(), plan: midWeek() })
  await expect(day(page, MONDAY).getByRole('heading', { level: 2 })).toBeInViewport()
  await expect(day(page, 'Thứ 7, 26/12').getByRole('heading', { level: 2 })).not.toBeInViewport()
})

test('mở app giữa tuần mà thực đơn có điều phải báo thì lời báo phải nằm trong màn hình', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile({ specialCare: true }), plan: midWeek() })
  await expect(day(page, MONDAY)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Bỏ \d+ bữa chưa nấu$/ })).toBeInViewport()
})

test('xem một món rồi quay lại thì đúng tuần và đúng chỗ đang xem, không nhảy về hôm nay', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile(), plan: midWeek() })
  const back = async (name: string) => {
    const dish = day(page, name).getByRole('group', { name: 'Trưa' }).getByRole('link')
    await dish.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => window.scrollY)
    await dish.click()
    await expect(page.getByRole('heading', { name: 'Cách nấu' })).toBeVisible()
    await page.goBack()
    await expect(day(page, name)).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before)
  }
  await back('Thứ 5, 31/12')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole('button', { name: '7 ngày trước' }).click()
  await page.getByRole('button', { name: '7 ngày sau' }).click()
  await page.getByRole('button', { name: '7 ngày sau' }).click()
  await expect(page.getByText('2/1 – 8/1')).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Đi chợ', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Đi chợ' })).toBeVisible()
  await page.goBack()
  await expect(page.getByText('2/1 – 8/1')).toBeVisible()
  // Bấm vào tab thì là mở mới, về lại tuần đang chạy.
  await tab(page, 'Đi chợ').click()
  await tab(page, 'Thực đơn').click()
  await expect(day(page, MONDAY)).toBeVisible()
})

test('thực đơn còn trỏ tới món không đọc được: hiện rõ và bỏ được', async ({ page }) => {
  await open(page, 'thuc-don', { profile: profile(), plan: { '2026-12-28': { ...emptyDay(), trua: { items: [{ recipeId: 'mon-da-mat', portion: 1 }, { recipeId: 'pho-bo', portion: 1 }] } } } })
  const lunch = day(page, MONDAY).getByRole('group', { name: 'Trưa' })
  await lunch.getByRole('button', { name: 'Bỏ món không còn trong app' }).click()
  await expect(lunch.getByRole('listitem')).toHaveCount(1)
  expect((await saved(page)).plan['2026-12-28']!.trua.items).toEqual([{ recipeId: 'pho-bo', portion: 1 }])
})
