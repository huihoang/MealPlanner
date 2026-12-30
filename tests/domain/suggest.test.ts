import { describe, expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { INGREDIENTS } from '../../src/data/ingredients'
import { suggestRecipes } from '../../src/domain/suggest'
import { computeTargets } from '../../src/domain/targets'
import { catalogOf, ingredient, person, recipe, TODAY } from './fixtures'

const catalog = catalogOf(
  [
    ingredient('bo', { name: 'Thịt bò', animal: true, meat: true, purine: 'vua' }), ingredient('hanh', { name: 'Hành tây' }), ingredient('trung', { animal: true }),
    ingredient('ca-chua'), ingredient('dau-hu'), ingredient('tieu'), ingredient('gao'),
  ],
  [
    recipe('bo-xao', [['bo', 100], ['hanh', 50], ['tieu', 1]]),
    recipe('trung-chien', [['trung', 100]]),
    recipe('dau-hu-sot', [['dau-hu', 150], ['ca-chua', 100]]),
    recipe('lau', [['bo', 100], ['hanh', 50], ['trung', 50], ['ca-chua', 50]]),
    recipe('com', [['gao', 50]], { role: 'tinh-bot' }),
    recipe('da-xoa', [['trung', 50]], { deleted: true }),
  ],
)
const staples = new Set(['tieu'])
const base = { catalog, staples, profile: null, targets: null, showAll: false }
const ids = (list: { recipe: { id: string } }[]) => list.map((s) => s.recipe.id)

test('đủ nguyên liệu, bỏ qua gia vị luôn có', () => {
  const { ready } = suggestRecipes({ ...base, fridge: { bo: { grams: 200 }, hanh: { grams: 100 } } })
  expect(ids(ready)).toEqual(['bo-xao'])
  expect(ready[0]!.missing).toEqual([])
  expect(ready[0]!.uses.sort()).toEqual(['bo', 'hanh'])
})

test('có một phần thì báo thiếu đúng phần còn lại', () => {
  const { ready, almost } = suggestRecipes({ ...base, fridge: { bo: { grams: 40 }, hanh: { grams: 100 } } })
  expect(ready).toEqual([])
  expect(almost.find((s) => s.recipe.id === 'bo-xao')!.missing).toEqual([{ id: 'bo', grams: 60 }])
})

test('hụt chút xíu vẫn coi là đủ', () => {
  expect(ids(suggestRecipes({ ...base, fridge: { bo: { grams: 90 }, hanh: { grams: 50 } } }).ready)).toEqual(['bo-xao'])
})

test('không rõ số lượng được tính là đủ', () => {
  expect(ids(suggestRecipes({ ...base, fridge: { trung: { grams: null } } }).ready)).toEqual(['trung-chien'])
})

test('chỉ gợi ý món dùng ít nhất một thứ trong tủ, thiếu tối đa 2 thứ', () => {
  const { ready, almost } = suggestRecipes({ ...base, fridge: { bo: { grams: 500 } } })
  expect(ready).toEqual([])
  expect(ids(almost)).toEqual(['bo-xao'])
})

test('tủ trống thì không gợi ý gì', () => {
  expect(suggestRecipes({ ...base, fridge: {} })).toEqual({ ready: [], almost: [] })
})

test('món đã xoá không được gợi ý', () => {
  expect(ids(suggestRecipes({ ...base, fridge: { trung: { grams: 500 } } }).ready)).not.toContain('da-xoa')
})

test('món chính xếp trước cơm', () => {
  expect(ids(suggestRecipes({ ...base, fridge: { gao: { grams: 500 }, trung: { grams: 500 } } }).ready)).toEqual(['trung-chien', 'com'])
})

describe('theo hồ sơ', () => {
  const vegan = person({ vegan: true })
  const targets = computeTargets(vegan, TODAY)
  const fridge = { trung: { grams: 500 }, 'dau-hu': { grams: 500 }, 'ca-chua': { grams: 500 } }

  test('chỉ gợi ý món hợp', () => {
    expect(ids(suggestRecipes({ ...base, profile: vegan, targets, fridge }).ready)).toEqual(['dau-hu-sot'])
  })

  test('món chưa xét được vì thiếu dữ liệu thì chỉ hiện khi bật xem tất cả', () => {
    const allergic = person({ avoidAllergens: ['tom-cua'] })
    const own = catalogOf(
      [ingredient('bun'), ingredient('mam', { name: 'Mắm nhà làm', nutrition: null, animal: null, allergens: null, purine: null })],
      [recipe('bun-mam', [['bun', 200], ['mam', 30]])],
    )
    const input = { ...base, catalog: own, profile: allergic, targets: computeTargets(allergic, TODAY), fridge: { bun: { grams: 500 }, mam: { grams: null } } }
    expect(suggestRecipes(input).ready).toEqual([])
    expect(suggestRecipes({ ...input, showAll: true }).ready[0]!.fit.unsure).toEqual(['Mắm nhà làm'])
  })

  test('bật xem tất cả thì hiện cả món không hợp, kèm lý do', () => {
    const { ready } = suggestRecipes({ ...base, profile: vegan, targets, fridge, showAll: true })
    expect(ids(ready).sort()).toEqual(['dau-hu-sot', 'trung-chien'])
    expect(ready.find((s) => s.recipe.id === 'trung-chien')!.fit.reasons[0]).toMatch(/không thuần chay/i)
  })
})

test('với kho món thật: đậu hũ và cà chua ra món đậu hũ sốt cà', () => {
  const real = buildCatalog()
  const realStaples = new Set([...real.ingredients.values()].filter((i) => i.staple).map((i) => i.id))
  const { ready, almost } = suggestRecipes({ ...base, catalog: real, staples: realStaples, fridge: { 'dau-hu': { grams: 300 }, 'ca-chua': { grams: null } } })
  expect(ids([...ready, ...almost])).toContain('dau-hu-sot-ca')
})

describe('rau gia vị thêm cho thơm', () => {
  const real = buildCatalog()
  const staples = new Set(INGREDIENTS.filter((i) => i.staple).map((i) => i.id))
  const suggest = (ids: string[]) =>
    suggestRecipes({ catalog: real, fridge: Object.fromEntries(ids.map((id) => [id, { grams: null }])), staples, profile: null, targets: null, showAll: false })

  test('có trứng và cà chua là nấu được, thiếu hành lá chỉ ghi chú', () => {
    const { ready } = suggest(['trung-ga', 'ca-chua'])
    const names = ready.map((s) => s.recipe.name)
    expect(names).toContain('Trứng chiên cà chua')
    expect(names).toContain('Canh cà chua trứng')
    const omelette = ready.find((s) => s.recipe.name === 'Trứng chiên cà chua')!
    expect(omelette).toMatchObject({ missing: [], skippable: ['hanh-la'] })
  })

  test('món lấy tên theo rau gia vị đó thì vẫn tính là thiếu', () => {
    const chicken = [...real.recipes.values()].find((r) => r.id === 'uc-ga-sa-chanh') ?? [...real.recipes.values()].find((r) => r.name.includes('sả chanh'))!
    const { ready, almost } = suggest(chicken.items.map((i) => i.id).filter((id) => id !== 'chanh'))
    expect(ready.map((s) => s.recipe.id)).not.toContain(chicken.id)
    expect(almost.find((s) => s.recipe.id === chicken.id)!.missing.map((m) => m.id)).toEqual(['chanh'])
  })

  test('dùng nhiều thì là nguyên liệu chính, không bỏ được', () => {
    const herbs = catalogOf([ingredient('bun'), ingredient('rau-thom')], [recipe('bun-tron', [['bun', 200], ['rau-thom', 40]])])
    const { ready, almost } = suggestRecipes({ ...base, catalog: herbs, fridge: { bun: { grams: null } } })
    expect(ready).toEqual([])
    expect(almost[0]!.missing).toEqual([{ id: 'rau-thom', grams: 40 }])
  })
})
