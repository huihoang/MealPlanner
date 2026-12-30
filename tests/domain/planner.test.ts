import { describe, expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { INGREDIENTS } from '../../src/data/ingredients'
import { dateRange } from '../../src/domain/dates'
import { emptyDay, evaluateDay } from '../../src/domain/day'
import { mealNeeds } from '../../src/domain/fridge'
import { generatePlan, swapOptions, type PlannerInput } from '../../src/domain/planner'
import { checkRecipe } from '../../src/domain/suitability'
import { computeTargets } from '../../src/domain/targets'
import { MAIN_SLOTS, type DayPlan, type Plan, type Profile, type Recipe } from '../../src/domain/types'
import { catalogOf, ingredient, nutrients, person, recipe, TODAY } from './fixtures'

const catalog = buildCatalog()
const staples = new Set(INGREDIENTS.filter((i) => i.staple).map((i) => i.id))
const dates = dateRange('2026-12-29', 7)
const role = (id: string) => catalog.recipes.get(id)!.role

function make(profile: Profile, overrides: Partial<PlannerInput> = {}) {
  return generatePlan({ profile, targets: computeTargets(profile, TODAY), catalog, dates, keep: {}, fridge: {}, staples, seed: 1, ...overrides })
}

const mainsOf = (plan: Plan, date: string) =>
  (['trua', 'toi'] as const).flatMap((slot) => plan[date]![slot].items.map((i) => i.recipeId)).filter((id) => ['man', 'du-bua'].includes(role(id)))

describe('cấu trúc thực đơn', () => {
  const { plan, blanks } = make(person())

  test('đủ 7 ngày, mỗi bữa là một món đủ bữa hoặc món mặn + rau canh + tinh bột', () => {
    expect(Object.keys(plan)).toEqual(dates)
    expect(blanks).toEqual([])
    for (const date of dates) {
      for (const slot of MAIN_SLOTS) {
        const roles = plan[date]![slot].items.map((i) => role(i.recipeId))
        expect(['du-bua', 'man,rau-canh,tinh-bot']).toContain(roles.join(','))
      }
    }
  })

  test('khẩu phần theo bậc 0,25 và trong khoảng cho phép', () => {
    const limits: Record<string, [number, number]> = { man: [0.5, 2], 'tinh-bot': [0.5, 2.5], 'du-bua': [0.75, 1.5], 'rau-canh': [1, 1], phu: [1, 1] }
    for (const day of Object.values(plan)) {
      for (const item of Object.values(day).flatMap((meal) => meal.items)) {
        const [min, max] = limits[role(item.recipeId)]!
        expect(item.portion).toBeGreaterThanOrEqual(min)
        expect(item.portion).toBeLessThanOrEqual(max)
        expect((item.portion * 4) % 1).toBe(0)
      }
    }
  })
})

test('cùng seed cho cùng thực đơn, khác seed cho thực đơn khác', () => {
  expect(make(person(), { seed: 7 })).toEqual(make(person(), { seed: 7 }))
  expect(make(person(), { seed: 7 }).plan).not.toEqual(make(person(), { seed: 8 }).plan)
})

test('món chính không lặp hai ngày liền và tối đa 2 lần mỗi tuần', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { plan } = make(person(), { seed })
    const all = dates.flatMap((date) => mainsOf(plan, date))
    for (const id of all) expect(all.filter((x) => x === id).length, id).toBeLessThanOrEqual(2)
    for (let i = 0; i < dates.length; i++) {
      const today = mainsOf(plan, dates[i]!)
      expect(new Set(today).size).toBe(today.length)
      if (i > 0) expect(today.filter((id) => mainsOf(plan, dates[i - 1]!).includes(id))).toEqual([])
    }
  }
})

test('không lặp món chính của ngày ngay trước ngày bắt đầu', () => {
  const profile = person()
  const first = mainsOf(make(profile).plan, dates[0]!)
  const yesterday = emptyDay()
  yesterday.toi.items = first.map((recipeId) => ({ recipeId, portion: 1 }))
  expect(mainsOf(make(profile, { keep: { '2026-12-28': yesterday } }).plan, dates[0]!).filter((id) => first.includes(id))).toEqual([])
})

describe('bữa đã nấu', () => {
  const profile = person({ conditions: ['huyet-ap'] })
  const targets = computeTargets(profile, TODAY)
  const cookedDay = emptyDay()
  // Bữa trưa đã ăn khá mặn: khoảng 1.300 mg natri sau khi giảm mặn.
  cookedDay.trua = { items: [{ recipeId: 'ca-kho-to', portion: 2 }, { recipeId: 'pho-bo', portion: 1.5 }], cooked: { 'ca-loc': 433 } }
  const keep = { [dates[0]!]: cookedDay }

  test('giữ nguyên, và được tính vào giới hạn của ngày đó', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const { plan } = make(profile, { keep, seed })
      expect(plan[dates[0]!]!.trua).toEqual(cookedDay.trua)
      const report = evaluateDay(plan[dates[0]!]!, { profile, targets, catalog })
      expect(report.hard).toEqual([])
      expect(plan[dates[0]!]!.toi.items.length).toBeGreaterThan(0)
    }
  })

  test('đã ăn hết giới hạn thì để trống bữa còn lại và nói vì sao, không nới giới hạn', () => {
    const salty = emptyDay()
    salty.trua = { items: Array.from({ length: 4 }, () => ({ recipeId: 'pho-bo', portion: 1.5 })), cooked: {} }
    const { plan, blanks } = make(profile, { keep: { [dates[0]!]: salty } })
    expect(plan[dates[0]!]!.toi.items).toEqual([])
    expect(plan[dates[0]!]!.toi.emptyReason).toMatch(/muối/)
    expect(blanks.map((b) => b.slot).sort()).toEqual(['sang', 'toi'])
    expect(plan[dates[1]!]!.toi.items.length).toBeGreaterThan(0)
  })
})

test('ưu tiên đồ trong tủ', () => {
  const fridge = { 'uc-ga': { grams: 600 }, 'bong-cai-xanh': { grams: 500 }, 'yen-mach': { grams: null } }
  const uses = (withFridge: boolean) => {
    let count = 0
    for (let seed = 1; seed <= 8; seed++) {
      const { plan } = make(person({ weightKg: 58 }), { seed, fridge: withFridge ? fridge : {} })
      for (const day of Object.values(plan)) {
        for (const item of Object.values(day).flatMap((m) => m.items)) {
          if (catalog.recipes.get(item.recipeId)!.items.some((i) => i.id in fridge)) count++
        }
      }
    }
    return count
  }
  expect(uses(true)).toBeGreaterThan(uses(false) * 1.3)
})

test('đồ tươi trong tủ được dùng phần lớn trong tuần, kể cả thứ app ít tự chọn', () => {
  const fridge = { 'ca-hoi': { grams: 300 }, 'mang-tay': { grams: 300 }, 'bong-cai-xanh': { grams: 400 }, 'thit-bo': { grams: 200 } }
  const used: Record<string, number> = {}
  const seeds = 8
  for (let seed = 1; seed <= seeds; seed++) {
    const { plan } = make(person(), { seed, fridge })
    const need = new Map<string, number>()
    for (const meal of Object.values(plan).flatMap((day) => Object.values(day))) {
      for (const [id, grams] of mealNeeds(meal, catalog, [])) need.set(id, (need.get(id) ?? 0) + grams)
    }
    for (const [id, { grams }] of Object.entries(fridge)) used[id] = (used[id] ?? 0) + Math.min(1, (need.get(id) ?? 0) / grams) / seeds
  }
  for (const [id, share] of Object.entries(used)) expect(share, id).toBeGreaterThan(0.6)
})

describe('giới hạn của bệnh không bị điểm cộng, điểm trừ khác che mất', () => {
  // Ba bữa, mỗi bữa một bát canh 668 mg natri: cộng lại 2.004 mg, chỉ nhỉnh hơn trần 2.000 mg một chút.
  // Món mặn nào cũng dùng hết 40 thứ đang có trong tủ, nên được cộng rất nhiều điểm.
  const profile = person({ conditions: ['huyet-ap'] })
  const targets = computeTargets(profile, TODAY)
  const three = [1, 2, 3]
  const extras = three.flatMap((n) => Array.from({ length: 40 }, (_, i) => `do-${n}-${i}`))
  const crafted = catalogOf(
    [
      ingredient('com-ca', { nutrition: nutrients({ kcal: 400, protein: 16, carb: 55, fat: 13, fiber: 6 }) }),
      ingredient('nuoc-canh', { nutrition: nutrients({ sodium: 668 }) }),
      ...extras.map((id) => ingredient(id)),
    ],
    [
      ...three.map((n) => recipe(`com-${n}`, [['com-ca', 200], ...extras.filter((id) => id.startsWith(`do-${n}-`)).map((id): [string, number] => [id, 20])], { slots: ['sang', 'trua', 'toi'] })),
      ...three.map((n) => recipe(`canh-${n}`, [['nuoc-canh', 100]], { role: 'rau-canh', slots: ['sang', 'trua', 'toi'] })),
    ],
  )
  const context = { profile, targets, catalog: crafted, staples: new Set<string>(), fridge: Object.fromEntries(extras.map((id) => [id, { grams: 20 }])) }
  const hardOf = (day: DayPlan) => evaluateDay(day, { profile, targets, catalog: crafted }).hard.map((i) => i.text)

  test('tạo thực đơn: thà để trống một bữa', () => {
    const date = dates[0]!
    const { plan, blanks } = generatePlan({ ...context, dates: [date], keep: {}, seed: 1 })
    expect(hardOf(plan[date]!)).toEqual([])
    expect(blanks).toHaveLength(1)
  })

  test('đổi món: không đưa ra món làm cả ngày vượt trần', () => {
    const date = dates[0]!
    const richSoup = recipe('canh-day', [['nuoc-canh', 100], ...extras.slice(80).map((id): [string, number] => [id, 20])], { role: 'rau-canh' })
    const plainSoup = recipe('canh-nhat', [['do-1-0', 20]], { role: 'rau-canh' })
    const more = catalogOf([...crafted.ingredients.values()], [...crafted.recipes.values(), richSoup, plainSoup])
    const day = emptyDay()
    day.sang.items = [{ recipeId: 'com-1', portion: 1 }, { recipeId: 'canh-1', portion: 1 }]
    day.trua.items = [{ recipeId: 'com-2', portion: 1 }, { recipeId: 'canh-2', portion: 1 }]
    // Đồ dành cho com-3 vẫn còn nguyên trong tủ, nên canh-day được cộng rất nhiều điểm.
    day.toi.items = [{ recipeId: 'com-1', portion: 1 }, { recipeId: 'canh-nhat', portion: 1 }]
    expect(hardOf(day)).toEqual([])
    // Đổi canh nhạt sang canh nào cũng thêm 668 mg, thành 2.004 mg.
    expect(swapOptions({ ...context, catalog: more, plan: { [date]: day }, date, slot: 'toi', index: 1 })).toEqual([])
  })
})

describe('hồ sơ quá ngặt', () => {
  const strict = person({ vegan: true, avoidAllergens: ['dau-nanh', 'lua-mi', 'dau-phong', 'hat-cay', 'me'] })

  test('kết thúc nhanh, món nào có cũng hợp, bữa trống có lý do', () => {
    const start = performance.now()
    const { plan, blanks } = make(strict)
    expect(performance.now() - start).toBeLessThan(2000)
    const targets = computeTargets(strict, TODAY)
    for (const date of dates) {
      for (const slot of MAIN_SLOTS) {
        const meal = plan[date]![slot]
        for (const item of meal.items) expect(checkRecipe(catalog.recipes.get(item.recipeId)!, strict, targets, catalog).ok).toBe(true)
        if (meal.items.length === 0) expect(meal.emptyReason).toBeTruthy()
        expect(blanks.some((b) => b.date === date && b.slot === slot)).toBe(meal.items.length === 0)
      }
    }
  })

  test('không còn món nào thì mọi bữa đều trống, nêu điều đang chặn nhiều món nhất', () => {
    const impossible = person({ vegan: true, avoidIngredients: INGREDIENTS.filter((i) => !i.staple && !i.animal).map((i) => i.id) })
    const { blanks } = make(impossible)
    expect(blanks).toHaveLength(21)
    for (const blank of blanks) expect(blank.reason).toMatch(/cần tránh/)
  })
})

describe('bữa phụ', () => {
  const snackCount = (profile: Profile) => dates.reduce((sum, date) => sum + make(profile).plan[date]!.phu.items.length, 0)
  const gym = person({ birthYear: 2001, heightCm: 178, weightKg: 75, activity: 'nhieu', goal: 'tang-co' })

  test('người ăn vừa phải thì không cần thêm', () => {
    expect(snackCount(person({ sex: 'nu', heightCm: 158, weightKg: 52, activity: 'nhe' }))).toBeLessThanOrEqual(2)
  })

  test('người tập nặng được thêm, tắt trong hồ sơ thì không', () => {
    expect(snackCount(gym)).toBeGreaterThanOrEqual(7)
    expect(snackCount({ ...gym, snacks: false })).toBe(0)
  })
})

test('không tự chọn món thiếu dữ liệu hoặc đã xoá', () => {
  const tempting: Recipe = { ...catalog.recipes.get('uc-ga-sa-chanh')!, id: 'mon-thieu', name: 'Món thiếu dữ liệu', custom: true, items: [{ id: 'la-la', g: 100 }] }
  const deleted: Recipe = { ...catalog.recipes.get('uc-ga-sa-chanh')!, id: 'mon-xoa', name: 'Món đã xoá', custom: true, deleted: true }
  const custom = buildCatalog({
    customRecipes: [tempting, deleted],
    customIngredients: [{ id: 'la-la', name: 'Lá lạ', aisle: 'rau-cu', edible: 1, sell: { label: 'bó', grams: 100, price: 0 }, nutrition: null, animal: null, allergens: null, purine: null, source: 'Bạn tự thêm', custom: true }],
  })
  for (let seed = 1; seed <= 5; seed++) {
    const { plan } = make(person(), { catalog: custom, seed })
    const used = Object.values(plan).flatMap((day) => Object.values(day)).flatMap((meal) => meal.items.map((i) => i.recipeId))
    expect(used).not.toContain('mon-thieu')
    expect(used).not.toContain('mon-xoa')
  }
})

describe('đổi món', () => {
  test.each([
    ['không bệnh', person()],
    ['tiểu đường, huyết áp', person({ conditions: ['tieu-duong', 'huyet-ap'] })],
    ['gout, vegan', person({ conditions: ['gout'], vegan: true })],
  ])('%s: tối đa 3 món khác, cùng vai trò, không làm ngày vượt giới hạn', (_name, profile) => {
    const targets = computeTargets(profile, TODAY)
    const { plan } = make(profile, { seed: 3 })
    const context = { profile, targets, catalog, fridge: {}, staples, plan }
    for (const date of dates.slice(0, 3)) {
      for (const slot of MAIN_SLOTS) {
        plan[date]![slot].items.forEach((current, index) => {
          const options = swapOptions({ ...context, date, slot, index })
          expect(options.length).toBeGreaterThan(0)
          expect(options.length).toBeLessThanOrEqual(3)
          for (const option of options) {
            expect(option.recipeId).not.toBe(current.recipeId)
            expect(role(option.recipeId)).toBe(role(current.recipeId))
            const day = structuredClone(plan[date]!)
            day[slot].items[index] = option
            expect(evaluateDay(day, { profile, targets, catalog }).hard).toEqual([])
          }
        })
      }
    }
  })
})

describe('thực đơn giống bữa ăn hằng ngày', () => {
  const weeks = (profile: Profile) => Array.from({ length: 12 }, (_, i) => make(profile, { seed: i + 1 }).plan)
  const animal = (id: string) => catalog.recipes.get(id)!.items.some((i) => catalog.ingredients.get(i.id)!.animal && !catalog.ingredients.get(i.id)!.staple)

  test('người ăn thường: phần lớn món chính có thịt, cá hoặc trứng', () => {
    const mains = weeks(person()).flatMap((plan) => dates.flatMap((date) => mainsOf(plan, date)))
    expect(mains.filter(animal).length / mains.length).toBeGreaterThan(0.65)
  })

  test('người tập gym không ăn chay: phần lớn đạm đến từ món có thịt, cá, trứng', () => {
    const gym = person({ birthYear: 2001, heightCm: 175, weightKg: 70, activity: 'nhieu', goal: 'tang-co' })
    const mains = weeks(gym).flatMap((plan) => dates.flatMap((date) => mainsOf(plan, date)))
    expect(mains.filter(animal).length / mains.length).toBeGreaterThan(0.55)
  })

  test('tinh bột chủ yếu là cơm', () => {
    const starches = weeks(person())
      .flatMap((plan) => Object.values(plan))
      .flatMap((day) => [...day.trua.items, ...day.toi.items])
      .map((i) => i.recipeId)
      .filter((id) => role(id) === 'tinh-bot')
    expect(starches.filter((id) => id.startsWith('com-')).length / starches.length).toBeGreaterThan(0.6)
  })

  test('món mặn và món rau trong cùng một bữa ít khi trùng nguyên liệu chính', () => {
    let meals = 0
    let overlapping = 0
    for (const plan of weeks(person())) {
      for (const day of Object.values(plan)) {
        for (const meal of [day.trua, day.toi]) {
          const [main, side] = meal.items.map((i) => catalog.recipes.get(i.recipeId)!)
          if (!main || !side) continue
          meals++
          const bulk = new Set(main.items.filter((i) => i.g >= 40).map((i) => i.id))
          if (side.items.some((i) => i.g >= 40 && bulk.has(i.id))) overlapping++
        }
      }
    }
    expect(overlapping / meals).toBeLessThan(0.05)
  })

  test('món ít gặp như gan, cua, sò không xuất hiện dày', () => {
    const mains = weeks(person({ goal: 'giam-can' })).flatMap((plan) => dates.flatMap((date) => mainsOf(plan, date)))
    const rare = mains.filter((id) => catalog.recipes.get(id)!.rare)
    expect(rare.length / mains.length).toBeLessThan(0.08)
  })
})
