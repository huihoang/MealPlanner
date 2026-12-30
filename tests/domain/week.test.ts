import { describe, expect, test } from 'vitest'
import { dateRange } from '../../src/domain/dates'
import { emptyDay } from '../../src/domain/day'
import { computeTargets } from '../../src/domain/targets'
import type { DayPlan, Plan } from '../../src/domain/types'
import { dayConcerns, defaultWindow, planConcerns, replaceSummary, weekSummary } from '../../src/domain/week'
import { catalogOf, ingredient, nutrients, person, recipe, TODAY } from './fixtures'

const day = (id = 'a'): DayPlan => ({
  ...emptyDay(),
  sang: { items: [{ recipeId: id, portion: 1 }] },
  trua: { items: [{ recipeId: id, portion: 1 }] },
  toi: { items: [{ recipeId: id, portion: 1 }] },
})
const planOf = (dates: string[]): Plan => Object.fromEntries(dates.map((d) => [d, day()]))

describe('defaultWindow: 7 ngày nào hiện ra khi mở app', () => {
  const today = '2026-12-30'
  test('chưa có thực đơn thì từ hôm nay', () => {
    expect(defaultWindow({}, today)).toBe(today)
  })
  test('đang giữa tuần thực đơn thì hiện trọn tuần đó', () => {
    expect(defaultWindow(planOf(dateRange('2026-12-28', 7)), today)).toBe('2026-12-28')
  })
  test('thực đơn bắt đầu từ ngày mai', () => {
    expect(defaultWindow(planOf(dateRange('2026-12-31', 7)), today)).toBe('2026-12-31')
  })
  test('dài hơn 7 ngày thì vẫn thấy hôm nay', () => {
    expect(defaultWindow(planOf(dateRange('2026-12-29', 10)), today)).toBe('2026-12-30')
  })
  test('thực đơn đã qua hết thì từ hôm nay', () => {
    expect(defaultWindow(planOf(dateRange('2026-12-20', 7)), today)).toBe(today)
  })
  test('ngày trống không tính là có thực đơn', () => {
    expect(defaultWindow({ '2027-01-20': emptyDay() }, today)).toBe(today)
  })
})

const meat = ingredient('thit', { animal: true, nutrition: nutrients({ kcal: 200, protein: 20 }), sell: { label: '100g', grams: 100, price: 10000 } })
const catalog = catalogOf([meat], [recipe('a', [['thit', 100]]), recipe('xoa', [['thit', 100]], { deleted: true })])
const context = (profile = person()) => ({ profile, targets: computeTargets(profile, TODAY), catalog })

describe('weekSummary', () => {
  test('cộng tiền cả tuần, calo chỉ lấy trung bình những ngày đủ 3 bữa chính', () => {
    const plan = planOf(['2026-12-28', '2026-12-29'])
    plan['2026-12-29']!.toi = { items: [] }
    expect(weekSummary(plan, dateRange('2026-12-28', 7), context())).toEqual({ days: 2, cost: 50000, avgKcal: 600 })
  })
  test('chưa ngày nào đủ bữa thì không có trung bình', () => {
    expect(weekSummary({}, dateRange('2026-12-28', 7), context())).toEqual({ days: 0, cost: 0, avgKcal: null })
  })
})

describe('planConcerns: thực đơn sắp tới còn đúng với hồ sơ không', () => {
  const today = '2026-12-28'
  test('đếm món không hợp ở các bữa chưa nấu từ hôm nay trở đi', () => {
    const plan = planOf(['2026-12-27', today])
    plan[today]!.sang.cooked = {}
    expect(planConcerns(plan, today, context(person({ vegan: true })))).toEqual({ meals: 2, dishes: 2, days: 0 })
    expect(planConcerns(plan, today, context())).toEqual({ meals: 2, dishes: 0, days: 0 })
  })

  test('đếm cả ngày vượt giới hạn dù từng món vẫn hợp', () => {
    // Mỗi bữa 100g bột đường, dưới 120g một bữa, nhưng cả ngày 300g thì quá trần 299g.
    const rice = ingredient('com', { nutrition: nutrients({ carb: 100 }) })
    const ctx = { ...context(person({ conditions: ['tieu-duong'] })), catalog: catalogOf([rice], [recipe('a', [['com', 100]])]) }
    const plan = planOf(['2026-12-27', today, '2026-12-29'])
    expect(planConcerns(plan, today, ctx)).toEqual({ meals: 6, dishes: 0, days: 2 })
    for (const slot of ['sang', 'trua', 'toi'] as const) plan[today]![slot].cooked = {}
    expect(planConcerns(plan, today, ctx)).toEqual({ meals: 3, dishes: 0, days: 1 })
  })
})

describe('dayConcerns: vạch đỏ ở dải ngày', () => {
  test('món không hợp ở bữa chưa nấu, kể cả khi mục tiêu chung không áp dụng được cho người này', () => {
    const vegan = context(person({ vegan: true, specialCare: true }))
    const noTargets = { ...vegan, targets: null }
    const open = day()
    expect(dayConcerns(open, vegan, noTargets)).toEqual({ meals: 3, dishes: 3, over: false })
    for (const slot of ['sang', 'trua', 'toi'] as const) open[slot].cooked = {}
    expect(dayConcerns(open, vegan, noTargets)).toEqual({ meals: 0, dishes: 0, over: false })
  })
})

describe('replaceSummary: tạo lại sẽ thay và giữ gì', () => {
  test('đếm bữa sẽ thay và bữa đã nấu được giữ', () => {
    const plan = planOf(['2026-12-27', '2026-12-28', '2026-12-29'])
    plan['2026-12-28']!.trua.cooked = {}
    expect(replaceSummary(plan, '2026-12-28')).toEqual({ replaced: 5, kept: 1 })
    expect(replaceSummary({}, '2026-12-28')).toEqual({ replaced: 0, kept: 0 })
  })
})
