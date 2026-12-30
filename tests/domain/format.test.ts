import { describe, expect, test } from 'vitest'
import { formatQty, money, roughMoney, num, parseNumber, searchKey } from '../../src/domain/format'
import type { Ingredient } from '../../src/domain/types'

describe('parseNumber đọc số kiểu Việt Nam', () => {
  test.each([
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['0,25', 0.25],
    ['0.125', 0.125],
    ['1.000', 1000],
    ['12.500', 12500],
    ['1.250.000', 1250000],
    ['1.234,5', 1234.5],
    ['15,000', 15000],
    ['1,250,000', 1250000],
    ['12,500.5', 12500.5],
    ['0,125', 0.125],
    ['1,25', 1.25],
    [' 65 ', 65],
    ['0', 0],
  ])('"%s" là %d', (input, expected) => {
    expect(parseNumber(input)).toBe(expected)
  })

  test.each(['', '  ', 'abc', '-3', '1,2,3', '1.000,000', '9'.repeat(400), 'NaN', '1e5', '1.2.3', '12kg', '.', ','])('"%s" không phải số', (input) => {
    expect(parseNumber(input)).toBeNull()
  })
})

test('searchKey bỏ dấu, thường hoá và gộp khoảng trắng', () => {
  expect(searchKey('Đậu hũ  Sốt Cà')).toBe('dau hu sot ca')
  expect(searchKey('Phở')).toBe('pho')
})

test('money và num viết theo kiểu Việt Nam', () => {
  expect(money(85000)).toBe('85.000đ')
  expect(money(1234567)).toBe('1.234.567đ')
  expect(num(1.5)).toBe('1,5')
  expect(num(1780)).toBe('1.780')
  expect(num(2)).toBe('2')
})

describe('formatQty', () => {
  const base: Ingredient = {
    id: 'x', name: 'X', aisle: 'do-kho', edible: 1, sell: { label: '100g', grams: 100, price: 1000 },
    nutrition: null, animal: false, allergens: [], purine: 'thap', source: 'test',
  }
  const egg = { ...base, edible: 0.86, unit: { label: 'quả', grams: 58 } }
  const sauce = { ...base, unit: { label: 'thìa cà phê', grams: 6 } }

  test('đổi gram ăn được sang đơn vị quen dùng', () => {
    expect(formatQty(egg, 50)).toBe('1 quả')
    expect(formatQty(egg, 100)).toBe('2 quả')
    expect(formatQty(sauce, 6)).toBe('1 thìa cà phê')
    expect(formatQty(sauce, 9)).toBe('1½ thìa cà phê')
    expect(formatQty(sauce, 3)).toBe('½ thìa cà phê')
  })

  test('không có đơn vị quen dùng thì viết gram', () => {
    expect(formatQty(base, 120)).toBe('120g')
    expect(formatQty(base, 2.5)).toBe('2,5g')
  })

  test('lượng quá nhỏ so với đơn vị thì viết gram thay vì làm tròn về 0', () => {
    expect(formatQty(sauce, 0.6)).toBe('0,6g')
  })
})

test('giá ước lượng không ghi lẻ tới từng đồng', () => {
  expect(roughMoney(17909)).toBe('18.000đ')
  expect(roughMoney(473123)).toBe('473.000đ')
  expect(roughMoney(8637)).toBe('8.600đ')
  expect(roughMoney(0)).toBe('0đ')
})
