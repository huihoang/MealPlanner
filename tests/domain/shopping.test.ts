import { describe, expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { INGREDIENTS } from '../../src/data/ingredients'
import { ROUNDING_SLACK } from '../../src/domain/buying'
import { dateRange } from '../../src/domain/dates'
import { emptyDay } from '../../src/domain/day'
import { mealNeeds } from '../../src/domain/fridge'
import { generatePlan } from '../../src/domain/planner'
import { makeRng } from '../../src/domain/rng'
import { buildShopping, shoppingText, unitText, type ShoppingInput } from '../../src/domain/shopping'
import { computeTargets } from '../../src/domain/targets'
import { ALL_SLOTS, type Condition, type Fridge, type Plan } from '../../src/domain/types'
import { catalogOf, ingredient, person, recipe, TODAY } from './fixtures'

const catalog = catalogOf(
  [
    ingredient('trung', { name: 'Trứng gà', aisle: 'trung-sua', edible: 0.86, unit: { label: 'quả', grams: 58 }, sell: { label: 'quả', grams: 58, price: 3300 } }),
    ingredient('thit', { name: 'Thịt heo', aisle: 'thit-ca', sell: { label: '100g', grams: 100, price: 14500 } }),
    ingredient('rau', { name: 'Rau muống', aisle: 'rau-cu', sell: { label: 'bó', grams: 500, price: 12000 } }),
    ingredient('muoi', { name: 'Muối', aisle: 'gia-vi', staple: true, salty: true }),
  ],
  [recipe('trung-chien', [['trung', 100], ['muoi', 1]]), recipe('thit-kho', [['thit', 110]]), recipe('rau-luoc', [['rau', 200]])],
)

function planOf(...days: [string, string[]][]): Plan {
  return Object.fromEntries(days.map(([date, ids]) => {
    const day = emptyDay()
    day.trua.items = ids.map((recipeId) => ({ recipeId, portion: 1 }))
    return [date, day]
  }))
}
const base: ShoppingInput = { plan: {}, today: '2026-12-29', fridge: {}, catalog, staples: new Set(['muoi']), conditions: [], bought: {} }
const lines = (input: Partial<ShoppingInput>) => buildShopping({ ...base, ...input }).groups.flatMap((g) => g.lines)

test('gộp các ngày, làm tròn lên theo đơn vị bán, bỏ gia vị luôn có', () => {
  const list = buildShopping({ ...base, plan: planOf(['2026-12-29', ['trung-chien', 'thit-kho']], ['2026-12-30', ['trung-chien', 'rau-luoc']]) })
  const [meat, veg, eggs] = list.groups
  expect(list.groups.map((g) => g.aisle)).toEqual(['thit-ca', 'rau-cu', 'trung-sua'])
  // Hai món, mỗi món 2 quả. 200g ăn được = 232,6g cả vỏ = 4,01 quả, phần lố do làm tròn thì bỏ qua.
  expect(eggs!.lines).toEqual([expect.objectContaining({ id: 'trung', units: 4, unitLabel: 'quả', grams: 232, cost: 13200, status: 'can-mua' })])
  expect(meat!.lines[0]).toMatchObject({ units: 2, grams: 200, cost: 29000 })
  expect(veg!.lines[0]).toMatchObject({ units: 1, cost: 12000 })
  expect(list.total).toBe(13200 + 29000 + 12000)
})

test('trừ phần có trong tủ, đủ rồi thì không hiện', () => {
  const plan = planOf(['2026-12-29', ['thit-kho', 'rau-luoc']])
  expect(lines({ plan, fridge: { thit: { grams: 60 }, rau: { grams: 300 } } })).toEqual([expect.objectContaining({ id: 'thit', units: 1 })])
})

test('bỏ bữa đã nấu và ngày đã qua', () => {
  const plan = planOf(['2026-12-28', ['thit-kho']], ['2026-12-29', ['rau-luoc']])
  plan['2026-12-29']!.trua.cooked = {}
  expect(lines({ plan })).toEqual([])
})

test('thứ có trong tủ nhưng không rõ lượng thì hiện "kiểm lại", không tính tiền', () => {
  const list = buildShopping({ ...base, plan: planOf(['2026-12-29', ['thit-kho', 'rau-luoc']]), fridge: { thit: { grams: null } } })
  expect(list.groups.flatMap((g) => g.lines).find((l) => l.id === 'thit')).toMatchObject({ status: 'kiem-lai', cost: 0 })
  expect(list).toMatchObject({ total: 12000, checkCount: 1 })
})

describe('đã mua', () => {
  const plan = planOf(['2026-12-29', ['thit-kho']])
  const bought = { thit: { units: 2, grams: 200, cost: 29000 } }

  test('vẫn hiện trong danh sách sau khi đã vào tủ, không tính vào tiền còn phải mua', () => {
    const list = buildShopping({ ...base, plan, fridge: { thit: { grams: 200 } }, bought })
    expect(list.groups[0]!.lines).toEqual([expect.objectContaining({ id: 'thit', status: 'da-mua', units: 2, cost: 29000 })])
    expect(list).toMatchObject({ total: 0, boughtTotal: 29000 })
  })

  test('thực đơn cần thêm thì có thêm dòng phải mua, dòng đã mua giữ nguyên', () => {
    const more = planOf(['2026-12-29', ['thit-kho']], ['2026-12-30', ['thit-kho']], ['2026-12-31', ['thit-kho']])
    const list = buildShopping({ ...base, plan: more, fridge: { thit: { grams: 200 } }, bought })
    expect(list.groups[0]!.lines.map((l) => [l.status, l.units])).toEqual([['can-mua', 2], ['da-mua', 2]])
  })

  test('đã nấu hết bữa dùng nó thì dòng đã mua vẫn còn đến khi dọn', () => {
    expect(lines({ plan: {}, bought })).toEqual([expect.objectContaining({ id: 'thit', status: 'da-mua' })])
  })
})

test('nguyên liệu hoặc món đã bị xoá không làm hỏng danh sách', () => {
  const plan = planOf(['2026-12-29', ['khong-con', 'rau-luoc']])
  expect(lines({ plan, bought: { 'nguyen-lieu-la': { units: 1, grams: 100, cost: 5000 } } }).map((l) => l.id)).toEqual(['rau'])
})

test('danh sách dạng chữ để gửi qua tin nhắn', () => {
  const list = buildShopping({ ...base, plan: planOf(['2026-12-29', ['trung-chien', 'rau-luoc', 'thit-kho']]), fridge: { thit: { grams: null } } })
  expect(shoppingText(list, [{ id: '1', name: 'Giấy bạc', done: false }, { id: '2', name: 'Nước rửa chén', done: true }])).toBe(
    ['Đi chợ', '', 'Thịt cá', '- Thịt heo: kiểm lại trong tủ', '', 'Rau củ quả', '- Rau muống: 1 bó', '', 'Trứng, sữa, đậu hũ', '- Trứng gà: 2 quả', '', 'Mua thêm', '- Giấy bạc', '', 'Ước tính: 18.600đ'].join('\n'),
  )
})

test('tủ lạnh cộng danh sách mua luôn đủ cho mọi bữa chưa nấu', () => {
  const real = buildCatalog()
  const staples = new Set(INGREDIENTS.filter((i) => i.staple).map((i) => i.id))
  const dates = dateRange('2026-12-29', 7)
  const rng = makeRng(5)
  for (let seed = 1; seed <= 20; seed++) {
    const conditions: Condition[] = seed % 3 === 0 ? ['huyet-ap'] : seed % 3 === 1 ? [] : ['tieu-duong']
    const profile = person({ conditions, vegan: seed % 4 === 0 })
    const fridge: Fridge = {}
    for (const ingredient of INGREDIENTS) if (rng() < 0.2) fridge[ingredient.id] = { grams: rng() < 0.2 ? null : Math.round(rng() * 400) }
    const { plan } = generatePlan({ profile, targets: computeTargets(profile, TODAY), catalog: real, dates, keep: {}, fridge, staples, seed })
    const list = buildShopping({ plan, today: dates[0]!, fridge, catalog: real, staples, conditions, bought: {} })
    const toBuy = new Map(list.groups.flatMap((g) => g.lines).map((l) => [l.id, l]))

    const needs = new Map<string, number>()
    for (const day of Object.values(plan)) {
      for (const slot of ALL_SLOTS) for (const [id, grams] of mealNeeds(day[slot], real, conditions)) needs.set(id, (needs.get(id) ?? 0) + grams)
    }
    for (const [id, grams] of needs) {
      if (staples.has(id)) continue
      if (fridge[id]?.grams === null) expect(toBuy.get(id)!.status).toBe('kiem-lai')
      else expect((fridge[id]?.grams ?? 0) + (toBuy.get(id)?.grams ?? 0), id).toBeGreaterThanOrEqual(grams * (1 - ROUNDING_SLACK) - 1e-6)
    }
  }
})

test.each([
  [1, '100g', '100g'], [3, '100g', '300g'], [12, '100g', '1,2kg'], [2, 'bó', '2 bó'], [1, '5 cây', '5 cây'], [2, '10 quả', '2 × 10 quả'],
  [1, 'nửa cái', 'nửa cái'], [2, 'nửa quả', '1 quả'], [3, 'nửa quả', '1½ quả'],
])('unitText: %i %s là "%s"', (units, unitLabel, expected) => {
  expect(unitText({ units, unitLabel })).toBe(expected)
})
