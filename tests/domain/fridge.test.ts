import { describe, expect, test } from 'vitest'
import { cookMeal, mealNeeds, reserve, uncookMeal } from '../../src/domain/fridge'
import { catalogOf, ingredient, recipe } from './fixtures'

const catalog = catalogOf(
  [ingredient('rau', { edible: 0.8 }), ingredient('thit'), ingredient('nuoc-mam', { salty: true, staple: true })],
  [recipe('rau-xao', [['rau', 80], ['nuoc-mam', 5]]), recipe('thit-xao-rau', [['thit', 100], ['rau', 40]])],
)
const staples = new Set(['nuoc-mam'])

test('nhu cầu một bữa: gộp cùng nguyên liệu, đổi ra lượng mua về, nhân khẩu phần', () => {
  const needs = mealNeeds({ items: [{ recipeId: 'rau-xao', portion: 1 }, { recipeId: 'thit-xao-rau', portion: 1.5 }] }, catalog, [])
  expect(needs.get('rau')).toBeCloseTo(100 + 75)
  expect(needs.get('thit')).toBeCloseTo(150)
})

test('nhu cầu tính trên lượng đã giảm mặn, bỏ qua món không còn trong danh mục', () => {
  const needs = mealNeeds({ items: [{ recipeId: 'rau-xao', portion: 1 }, { recipeId: 'khong-con', portion: 1 }] }, catalog, ['huyet-ap'])
  expect(needs.get('nuoc-mam')).toBeCloseTo(3)
})

describe('đánh dấu đã nấu', () => {
  const needs = new Map([['rau', 100], ['thit', 150], ['nuoc-mam', 5]])

  test('trừ đúng lượng, hết thì bỏ khỏi tủ, không bao giờ âm', () => {
    const { fridge, used } = cookMeal({ rau: { grams: 250 }, thit: { grams: 90 } }, needs, staples)
    expect(fridge).toEqual({ rau: { grams: 150 } })
    expect(used).toEqual({ rau: 100, thit: 90 })
  })

  test('không trừ gia vị luôn có, thứ không rõ lượng và thứ không có trong tủ', () => {
    const { fridge, used } = cookMeal({ thit: { grams: null }, 'nuoc-mam': { grams: 100 } }, needs, staples)
    expect(fridge).toEqual({ thit: { grams: null }, 'nuoc-mam': { grams: 100 } })
    expect(used).toEqual({})
  })

  test('hoàn tác trả đúng lượng cũ, kể cả thứ đã hết', () => {
    const before = { rau: { grams: 250 }, thit: { grams: 90 } }
    const { fridge, used } = cookMeal(before, needs, staples)
    expect(uncookMeal(fridge, used)).toEqual(before)
  })

  test('hoàn tác khi người dùng đã đổi sang "không rõ" thì giữ nguyên không rõ', () => {
    expect(uncookMeal({ rau: { grams: null } }, { rau: 100 })).toEqual({ rau: { grams: null } })
  })

  test('không sửa dữ liệu đầu vào', () => {
    const before = { rau: { grams: 250 } }
    cookMeal(before, needs, staples)
    expect(before).toEqual({ rau: { grams: 250 } })
  })
})

test('giữ phần cho các bữa sắp nấu trước khi xếp thực đơn mới', () => {
  expect(reserve({ rau: { grams: 250 }, thit: { grams: 90 }, ca: { grams: null } }, [new Map([['rau', 100], ['thit', 150], ['ca', 50]])])).toEqual({
    rau: { grams: 150 }, ca: { grams: null },
  })
})
