import { describe, expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { RECIPES } from '../../src/data/recipes'
import { searchKey } from '../../src/domain/format'
import { dishNutrition } from '../../src/domain/nutrition'
import { checkRecipe } from '../../src/domain/suitability'
import { computeTargets } from '../../src/domain/targets'
import type { Condition, Profile, Recipe, Role } from '../../src/domain/types'
import { person, TODAY } from '../domain/fixtures'

const catalog = buildCatalog()

/** Cách gọi tắt trong lời hướng dẫn, khi tên đầy đủ nghe không tự nhiên. */
const SPOKEN: Record<string, string[]> = {
  'thit-heo-nac': ['thit'], 'thit-bo': ['thit bo', 'bo'], 'ga-ta': ['ga'], 'uc-ga': ['uc ga', 'ga'], 'dui-ga': ['ga'],
  'ca-dieu-hong': ['ca'], 'ca-loc': ['ca'], 'ca-thu': ['ca'], 'ca-hoi': ['ca'], 'ca-ngu': ['ca'], 'ca-basa': ['ca'], 'ca-chep': ['ca'], 'ca-trich': ['ca'],
  'sua-tach-beo': ['sua'], 'sua-chua-hy-lap': ['sua chua'], 'sua-chua': ['sua chua'], 'rau-thom': ['rau thom', 'hung que', 'tia to'],
  'dau-hu-non': ['dau hu'], 'suon-non-chay': ['suon chay', 'suon non chay'], 'banh-mi-nguyen-cam': ['banh mi'], 'dau-nanh-long': ['dau nanh'],
  'mi-trung': ['mi'], 'bo-dau-phong': ['bo dau phong'], 'suon-heo': ['suon'], 'gan-heo': ['gan'],
}

/** Thứ hay bị bỏ quên trong danh sách vì chỉ dùng một chút, và không phải gia vị luôn có. */
const EASILY_FORGOTTEN: [string, string][] = [
  ['giam', 'giấm'], ['chanh', 'chanh'], ['ot', 'ớt(?! chuông)'], ['gung', 'gừng'], ['sa', 'sả'], ['hanh-la', 'hành lá'], ['hanh-tay', 'hành tây'],
  ['ngo-ri', 'ngò rí'], ['thi-la', 'thì là'], ['nuoc-tuong', 'nước tương'], ['dau-hao', 'dầu hào'], ['dau-me', 'dầu mè'], ['me-chua', 'me'],
  ['bot-nghe', 'nghệ'], ['ca-ri', 'cà ri'], ['nuoc-cot-dua', 'cốt dừa'],
]
const wholeWord = (word: string) => new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'u')

function mentions(recipe: Recipe, ingredientId: string): boolean {
  const ingredient = catalog.ingredients.get(ingredientId)!
  const text = searchKey(recipe.steps.join(' '))
  const words = [ingredient.name, ...(ingredient.aliases ?? [])].map(searchKey).concat(SPOKEN[ingredientId] ?? [])
  return words.some((word) => new RegExp(`(^|[^a-z])${word.replace(/[()]/g, '\\$&')}([^a-z]|$)`).test(text))
}

const standard = (overrides: Partial<Profile>) => person({ birthYear: 1986, sex: 'nu', heightCm: 160, weightKg: 58, ...overrides })

function suitable(profile: Profile, role: Role[], slot?: 'sang' | 'trua'): Recipe[] {
  const targets = computeTargets(profile, TODAY)
  return RECIPES.filter((r) => role.includes(r.role) && (!slot || r.slots.includes(slot)) && checkRecipe(r, profile, targets, catalog).ok)
}

test('có ít nhất 60 món, id và tên không trùng', () => {
  expect(RECIPES.length).toBeGreaterThanOrEqual(60)
  expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length)
  expect(new Set(RECIPES.map((r) => searchKey(r.name))).size).toBe(RECIPES.length)
})

describe.each(RECIPES.map((r) => [r.name, r] as const))('%s', (_name, recipe) => {
  test('nguyên liệu có thật, không lặp, lượng lớn hơn 0', () => {
    expect(recipe.items.length).toBeGreaterThan(0)
    expect(new Set(recipe.items.map((i) => i.id)).size).toBe(recipe.items.length)
    for (const item of recipe.items) {
      expect(catalog.ingredients.has(item.id), item.id).toBe(true)
      expect(item.g).toBeGreaterThan(0)
    }
  })

  test('hướng dẫn đủ bước và nhắc tới mọi nguyên liệu cần chuẩn bị', () => {
    expect(recipe.steps.length).toBeGreaterThanOrEqual(recipe.role === 'phu' ? 1 : 3)
    expect(recipe.minutes).toBeGreaterThan(0)
    for (const step of recipe.steps) expect(step).toMatch(/^\p{Lu}.*\.$/su)
    const forgotten = recipe.items.map((i) => i.id).filter((id) => !catalog.ingredients.get(id)!.staple && !mentions(recipe, id))
    expect(forgotten).toEqual([])
  })

  test('hướng dẫn không nhắc tới thứ phải mua mà danh sách nguyên liệu không có', () => {
    const listed = new Set(recipe.items.map((i) => i.id))
    const text = recipe.steps.join(' ').toLowerCase()
    expect(EASILY_FORGOTTEN.filter(([id, word]) => !listed.has(id) && wholeWord(word).test(text)).map(([id]) => id)).toEqual([])
  })

  test('không quá mặn và năng lượng hợp với vai trò', () => {
    const n = dishNutrition(recipe, 1, catalog, [])
    const range: Record<Role, { kcal: [number, number]; sodium: number }> = {
      man: { kcal: [140, 340], sodium: 600 },
      'rau-canh': { kcal: [25, 150], sodium: 325 },
      'tinh-bot': { kcal: [170, 210], sodium: 80 },
      'du-bua': { kcal: [280, 560], sodium: 720 },
      phu: { kcal: [35, 400], sodium: 170 },
    }
    expect(n.missing).toEqual([])
    expect(n.kcal).toBeGreaterThanOrEqual(range[recipe.role].kcal[0])
    expect(n.kcal).toBeLessThanOrEqual(range[recipe.role].kcal[1])
    expect(n.sodium).toBeLessThanOrEqual(range[recipe.role].sodium)
  })
})

describe('đủ lựa chọn cho từng người', () => {
  test('vegan', () => {
    const vegan = standard({ vegan: true })
    expect(suitable(vegan, ['du-bua'], 'sang').length).toBeGreaterThanOrEqual(6)
    expect(suitable(vegan, ['man']).length).toBeGreaterThanOrEqual(10)
    expect(suitable(vegan, ['rau-canh']).length).toBeGreaterThanOrEqual(8)
    expect(suitable(vegan, ['phu']).length).toBeGreaterThanOrEqual(5)
  })

  test.each<Condition>(['tieu-duong', 'huyet-ap', 'gout', 'mo-mau'])('%s', (condition) => {
    const profile = standard({ conditions: [condition] })
    expect(suitable(profile, ['du-bua'], 'sang').length).toBeGreaterThanOrEqual(6)
    expect(suitable(profile, ['man']).length).toBeGreaterThanOrEqual(8)
    expect(suitable(profile, ['rau-canh']).length).toBeGreaterThanOrEqual(8)
  })

  test('cơm trắng dùng được cho người tiểu đường, chè thì không', () => {
    const profile = standard({ conditions: ['tieu-duong'] })
    const targets = computeTargets(profile, TODAY)
    expect(checkRecipe(catalog.recipes.get('com-trang')!, profile, targets, catalog).ok).toBe(true)
    expect(checkRecipe(catalog.recipes.get('che-dau-xanh')!, profile, targets, catalog).ok).toBe(false)
  })
})

describe('buildCatalog', () => {
  test('giá người dùng sửa thay cho giá ước lượng', () => {
    const custom = buildCatalog({ prices: { 'thit-bo': 35000 } })
    expect(custom.ingredients.get('thit-bo')!.sell.price).toBe(35000)
    expect(catalog.ingredients.get('thit-bo')!.sell.price).not.toBe(35000)
  })

  test('món người dùng sửa đè lên món gốc cùng id, món tự thêm được nối vào', () => {
    const pho: Recipe = { ...catalog.recipes.get('pho-bo')!, name: 'Phở bò kiểu nhà mình', custom: true }
    const own: Recipe = { ...pho, id: 'mon-rieng', name: 'Món riêng' }
    const custom = buildCatalog({ customRecipes: [pho, own] })
    expect(custom.recipes.get('pho-bo')!.name).toBe('Phở bò kiểu nhà mình')
    expect(custom.recipes.size).toBe(catalog.recipes.size + 1)
  })
})
