import { describe, expect, test } from 'vitest'
import { INGREDIENTS } from '../../src/data/ingredients'
import { searchKey } from '../../src/domain/format'
import type { Allergen, Ingredient } from '../../src/domain/types'

const byId = new Map(INGREDIENTS.map((i) => [i.id, i]))
const get = (id: string): Ingredient => {
  const found = byId.get(id)
  if (!found) throw new Error(`thiếu nguyên liệu ${id}`)
  return found
}

/** Gia vị khô nhiều xơ và tinh dầu, công thức năng lượng chung không áp dụng được. Mỗi món chỉ dùng dưới 2g. */
const DRY_SPICES = new Set(['tieu', 'ca-ri'])

/** Chưa tìm được số liệu đáng tin: app để trống thay vì tự đặt số, nhưng vẫn biết nhóm dị ứng. */
const NO_DATA = ['mam-tom', 'tom-kho']

test('chỉ những thứ đã biết là thiếu nguồn mới để trống dinh dưỡng', () => {
  expect(INGREDIENTS.filter((i) => i.nutrition === null).map((i) => i.id).sort()).toEqual(NO_DATA)
})

test('có khoảng 120 nguyên liệu, id và tên không trùng', () => {
  expect(INGREDIENTS.length).toBeGreaterThanOrEqual(115)
  expect(byId.size).toBe(INGREDIENTS.length)
  expect(new Set(INGREDIENTS.map((i) => searchKey(i.name))).size).toBe(INGREDIENTS.length)
})

describe.each(INGREDIENTS.map((i) => [i.id, i] as const))('%s', (_id, ing) => {
  test('đủ nguồn, giá và tỉ lệ ăn được hợp lệ', () => {
    expect(ing.source).toMatch(ing.nutrition ? /TPVN \d+|USDA \d+/ : /^Chưa có số liệu/)
    expect(ing.edible).toBeGreaterThan(0)
    expect(ing.edible).toBeLessThanOrEqual(1)
    expect(ing.sell.price).toBeGreaterThan(0)
    expect(ing.sell.grams).toBeGreaterThan(0)
  })

  test('thịt cá luôn là gốc động vật', () => {
    if (ing.meat) expect(ing.animal).toBe(true)
  })
})

test.each(INGREDIENTS.flatMap((i) => (i.nutrition ? [[i.id, i.nutrition] as const] : [])))('%s: số liệu dinh dưỡng tự nhất quán', (id, n) => {
  const computed = 4 * n.protein + 4 * n.carb + 9 * n.fat + 2 * n.fiber
  if (!DRY_SPICES.has(id)) expect(Math.abs(n.kcal - computed)).toBeLessThanOrEqual(Math.max(25, 0.2 * n.kcal))
  expect(n.satFat).toBeLessThanOrEqual(n.fat + 0.01)
  for (const value of Object.values(n)) expect(value).toBeGreaterThanOrEqual(0)
})

describe('nhóm dị ứng và purin quyết định an toàn', () => {
  test.each<[string, Allergen[]]>([
    ['nuoc-mam', ['ca']],
    ['nuoc-tuong', ['dau-nanh', 'lua-mi']],
    ['tom', ['tom-cua']],
    ['tom-kho', ['tom-cua']],
    ['mam-tom', ['tom-cua']],
    ['muc', ['ngheu-so-muc']],
    ['dau-hao', ['ngheu-so-muc']],
    ['trung-ga', ['trung']],
    ['sua-tuoi', ['sua']],
    ['dau-hu', ['dau-nanh']],
    ['banh-mi', ['lua-mi']],
    ['mi-trung', ['lua-mi', 'trung']],
    ['dau-phong', ['dau-phong']],
    ['hat-dieu', ['hat-cay']],
    ['dau-me', ['me']],
  ])('%s thuộc nhóm %j', (id, allergens) => {
    expect(get(id).allergens).toEqual(expect.arrayContaining(allergens))
  })

  test('mọi hải sản có vỏ, nội tạng là nhiều purin', () => {
    for (const id of ['tom', 'tom-kho', 'mam-tom', 'muc', 'gan-heo', 'cua-be', 'so-huyet', 'ca-trich']) expect(get(id).purine).toBe('cao')
    for (const id of ['thit-bo', 'uc-ga', 'ca-hoi']) expect(get(id).purine).toBe('vua')
    expect(get('dau-hu').purine).toBe('thap')
  })

  test('mọi thứ gốc động vật đều được đánh dấu', () => {
    for (const id of ['nuoc-mam', 'mam-tom', 'tom-kho', 'dau-hao', 'trung-ga', 'sua-chua', 'mat-ong', 'mi-trung']) expect(get(id).animal).toBe(true)
    for (const id of ['nuoc-tuong', 'dau-hu', 'banh-mi', 'sua-dau-nanh']) expect(get(id).animal).toBe(false)
  })
})

test('gia vị cơ bản đúng danh sách đã chốt', () => {
  const staples = INGREDIENTS.filter((i) => i.staple).map((i) => i.id)
  expect(staples.sort()).toEqual(['dau-an', 'duong', 'hanh-tim', 'muoi', 'nuoc-mam', 'tieu', 'toi'].sort())
})

test('gia vị mặn và đường thêm được đánh dấu để app tự giảm', () => {
  const salty = INGREDIENTS.filter((i) => i.salty).map((i) => i.id)
  expect(salty.sort()).toEqual(['dau-hao', 'mam-tom', 'muoi', 'nuoc-mam', 'nuoc-tuong'])
  const sweet = INGREDIENTS.filter((i) => i.addedSugar).map((i) => i.id)
  expect(sweet.sort()).toEqual(['duong', 'mat-ong'])
})
