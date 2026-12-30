import { expect, test } from '@playwright/test'
import { createPlan, day, open, tab } from './helpers'

test('trọn luồng của một người dùng mới', async ({ page }) => {
  await open(page)

  // Hồ sơ
  await expect(page.getByRole('heading', { name: 'Hồ sơ của bạn' })).toBeVisible()
  await page.getByLabel('Năm sinh').fill('1978')
  await page.getByRole('radio', { name: 'Nữ', exact: true }).check()
  await page.getByLabel('Chiều cao').fill('156')
  await page.getByLabel('Cân nặng').fill('58,5')
  await page.getByRole('radio', { name: /^Nhẹ/ }).check()
  await page.getByRole('checkbox', { name: 'Tiểu đường type 2' }).check()
  await page.getByRole('radio', { name: 'Giảm cân' }).check()
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByRole('heading', { name: 'Mục tiêu mỗi ngày' })).toBeVisible()
  await expect(page.getByText('insulin')).toBeVisible()

  // Thực đơn
  await tab(page, 'Thực đơn').click()
  await createPlan(page)
  for (const name of ['Thứ 2, 28/12', 'Thứ 3, 29/12', 'Chủ nhật, 3/1']) await expect(day(page, name)).toBeVisible()
  await expect(page.getByText('Thông tin tham khảo, không thay chỉ định của bác sĩ.')).toBeVisible()

  // Đổi món
  const lunch = day(page, 'Thứ 2, 28/12').getByRole('group', { name: 'Trưa' })
  const first = lunch.getByRole('listitem').first()
  const before = await first.getByRole('link').innerText()
  await first.getByRole('button', { name: /^Đổi/ }).click()
  const swap = page.getByRole('dialog', { name: /^Đổi/ })
  const option = swap.getByRole('list', { name: 'Món thay được' }).getByRole('button').first()
  await option.click()
  await expect(swap).toBeHidden()
  await expect(first.getByRole('link')).not.toHaveText(before, { useInnerText: true })

  // Đi chợ
  await tab(page, 'Đi chợ').click()
  await expect(page.getByRole('heading', { name: 'Đi chợ', level: 1 })).toBeVisible()
  const unticked = page.getByRole('checkbox', { checked: false })
  const count = await unticked.count()
  expect(count).toBeGreaterThan(10)
  const line = page.getByRole('listitem').filter({ has: unticked }).first()
  const bought = (await line.getByRole('checkbox').getAttribute('aria-label'))!
  await line.getByRole('checkbox').click()
  await expect(page.getByRole('checkbox', { name: bought, checked: true })).toBeVisible()

  // Tủ lạnh có ngay thứ vừa mua
  await tab(page, 'Tủ lạnh').click()
  await expect(page.getByRole('button', { name: new RegExp(`^${bought}`) })).toBeVisible()
  const entry = page.getByRole('combobox', { name: 'Thêm nguyên liệu đang có' })
  for (const text of ['trung ga', 'ca chua', 'rau muong']) {
    await entry.fill(text)
    await entry.press('Enter')
  }
  await expect(page.getByRole('button', { name: /^Trứng gà/ })).toBeVisible()

  // Gợi ý món, rồi xem cách nấu
  const ready = page.getByRole('region', { name: 'Đủ nguyên liệu' })
  await ready.getByRole('link', { name: /Rau muống luộc/ }).click()
  await expect(page.getByRole('heading', { name: 'Rau muống luộc', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cách nấu' })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm vào thực đơn' }).click()
  const add = page.getByRole('dialog', { name: 'Thêm vào thực đơn' })
  await add.getByRole('radio', { name: /28\/12/ }).check()
  await add.getByRole('radio', { name: 'Tối' }).check()
  await add.getByRole('button', { name: 'Thêm món' }).click()

  // Đã nấu
  await tab(page, 'Thực đơn').click()
  const dinner = day(page, 'Thứ 2, 28/12').getByRole('group', { name: 'Tối' })
  await expect(dinner.getByRole('link', { name: /Rau muống luộc/ }).last()).toBeVisible()
  await dinner.getByRole('button', { name: 'Đã nấu' }).click()
  await expect(dinner.getByRole('button', { name: 'Đã nấu', pressed: true })).toBeVisible()
  await expect(dinner.getByRole('button', { name: /^Đổi/ })).toHaveCount(0)

  // Mở lại app thì còn nguyên
  await page.reload()
  await expect(day(page, 'Thứ 2, 28/12').getByRole('group', { name: 'Tối' }).getByRole('button', { name: 'Đã nấu', pressed: true })).toBeVisible()
})
