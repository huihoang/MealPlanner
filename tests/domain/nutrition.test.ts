import { describe, expect, test } from 'vitest'
import { adjustedItems, dishCost, dishNutrition, UNKNOWN_INGREDIENT } from '../../src/domain/nutrition'
import { catalogOf, ingredient, nutrients, recipe } from './fixtures'

const catalog = catalogOf([
  ingredient('nuoc-mam', { nutrition: nutrients({ kcal: 35, sodium: 7720 }), salty: true }),
  ingredient('duong', { nutrition: nutrients({ kcal: 397, carb: 99, sugar: 99 }), addedSugar: true }),
  ingredient('thit', { nutrition: nutrients({ kcal: 139, protein: 19, fat: 7, sodium: 76 }), animal: true, meat: true, sell: { label: '100g', grams: 100, price: 14500 } }),
  ingredient('rau', { nutrition: nutrients({ kcal: 25, fiber: 2 }), edible: 0.8, sell: { label: 'bó', grams: 400, price: 12000 } }),
  ingredient('la', { nutrition: null }),
])
const dish = recipe('kho', [['thit', 100], ['nuoc-mam', 10], ['duong', 8], ['rau', 100]])

describe('giảm mặn, giảm đường theo bệnh', () => {
  test('không bệnh thì giữ nguyên công thức', () => {
    expect(adjustedItems(dish, catalog, [])).toEqual([
      { id: 'thit', g: 100, original: 100, reduced: false },
      { id: 'nuoc-mam', g: 10, original: 10, reduced: false },
      { id: 'duong', g: 8, original: 8, reduced: false },
      { id: 'rau', g: 100, original: 100, reduced: false },
    ])
  })

  test('cao huyết áp chỉ giảm gia vị mặn, tiểu đường chỉ giảm đường', () => {
    const salt = adjustedItems(dish, catalog, ['huyet-ap'])
    expect(salt.find((i) => i.id === 'nuoc-mam')).toEqual({ id: 'nuoc-mam', g: 6, original: 10, reduced: true })
    expect(salt.find((i) => i.id === 'duong')!.reduced).toBe(false)
    const sugar = adjustedItems(dish, catalog, ['tieu-duong'])
    expect(sugar.find((i) => i.id === 'duong')).toEqual({ id: 'duong', g: 4, original: 8, reduced: true })
    expect(sugar.find((i) => i.id === 'nuoc-mam')!.reduced).toBe(false)
  })
})

describe('dinh dưỡng một món', () => {
  test('cộng đúng từng nguyên liệu theo gram ăn được', () => {
    const n = dishNutrition(dish, 1, catalog, [])
    expect(n.sodium).toBeCloseTo(76 + 772)
    expect(n.protein).toBeCloseTo(19)
    expect(n.addedSugar).toBeCloseTo(7.92)
    expect(n.meat).toBe(100)
    expect(n.fiber).toBeCloseTo(2)
    expect(n.missing).toEqual([])
  })

  test('nhân theo khẩu phần và tính trên lượng đã giảm mặn', () => {
    expect(dishNutrition(dish, 1.5, catalog, ['huyet-ap']).sodium).toBeCloseTo(1.5 * (76 + 463.2))
  })

  test('nguyên liệu chưa có dinh dưỡng được nêu tên, không âm thầm tính là 0', () => {
    expect(dishNutrition(recipe('la-luoc', [['la', 100]]), 1, catalog, []).missing).toEqual(['la'])
  })

  test('nguyên liệu đã bị xoá khỏi danh mục cũng được nêu, không làm hỏng phép tính', () => {
    const n = dishNutrition(recipe('x', [['khong-con', 50], ['thit', 100]]), 1, catalog, [])
    expect(n.missing).toEqual([UNKNOWN_INGREDIENT])
    expect(n.protein).toBeCloseTo(19)
  })
})

describe('giá một món', () => {
  test('tính cả phần bỏ đi: 100g rau ăn được cần mua 125g', () => {
    expect(dishCost(recipe('rau-luoc', [['rau', 100]]), 1, catalog, [])).toBeCloseTo(125 * 30)
  })

  test('nhân theo khẩu phần', () => {
    expect(dishCost(recipe('thit-luoc', [['thit', 100]]), 2, catalog, [])).toBeCloseTo(29000)
  })
})
