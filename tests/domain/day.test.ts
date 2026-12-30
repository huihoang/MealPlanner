import { describe, expect, test } from 'vitest'
import { emptyDay, evaluateDay } from '../../src/domain/day'
import { computeTargets } from '../../src/domain/targets'
import type { DayPlan, PlanItem, Profile } from '../../src/domain/types'
import { catalogOf, ingredient, nutrients, person, recipe, TODAY } from './fixtures'

const catalog = catalogOf(
  [
    ingredient('com', { nutrition: nutrients({ kcal: 400, carb: 80, protein: 10, fat: 4, fiber: 4 }) }),
    ingredient('thit', { nutrition: nutrients({ kcal: 200, protein: 25, fat: 10, satFat: 3, sodium: 100 }), animal: true, meat: true, purine: 'vua' }),
    ingredient('man', { nutrition: nutrients({ sodium: 10000 }), salty: true }),
    ingredient('la', { nutrition: null }),
  ],
  [
    recipe('com-dia', [['com', 100]]),
    recipe('thit-nuong', [['thit', 100]]),
    recipe('mon-man', [['com', 50], ['man', 7]]),
    recipe('la-luoc', [['la', 100]]),
  ],
)

function day(meals: Partial<Record<keyof DayPlan, PlanItem[]>>): DayPlan {
  const result = emptyDay()
  for (const [slot, items] of Object.entries(meals)) result[slot as keyof DayPlan].items = items
  return result
}
const item = (recipeId: string, portion = 1): PlanItem => ({ recipeId, portion })
const evaluate = (plan: DayPlan, profile: Profile | null) =>
  evaluateDay(plan, { profile, targets: profile && computeTargets(profile, TODAY), catalog })

test('ngày trống không báo gì', () => {
  const report = evaluate(emptyDay(), person())
  expect(report).toMatchObject({ cost: 0, hard: [], soft: [], good: [] })
  expect(report.total.kcal).toBe(0)
})

test('cộng đúng dinh dưỡng và giá theo khẩu phần', () => {
  const report = evaluate(day({ sang: [item('com-dia')], trua: [item('com-dia', 1.5), item('thit-nuong', 2)] }), null)
  expect(report.total.kcal).toBeCloseTo(400 * 2.5 + 400)
  expect(report.total.protein).toBeCloseTo(10 * 2.5 + 50)
  expect(report.cost).toBeCloseTo(1000 * 2.5 + 2000)
  expect(report.hard).toEqual([])
  expect(report.soft).toEqual([])
})

test('món không còn trong danh mục: không hỏng cả ngày, nhưng tổng là chưa đủ nên không khen', () => {
  const report = evaluate(day({ sang: [item('khong-con')], trua: [item('com-dia')], toi: [item('com-dia')] }), person({ conditions: ['huyet-ap'] }))
  expect(report.total.kcal).toBeCloseTo(800)
  expect(report.soft.find((i) => i.key === 'missing')?.text).toMatch(/món không còn trong app/)
  expect(report.good).not.toContain('Ít muối')
})

describe('giới hạn cứng', () => {
  test('cao huyết áp: natri cả ngày quá 2.000 mg', () => {
    const profile = person({ conditions: ['huyet-ap'] })
    // Mỗi phần 700 mg, app giảm mặn còn 420 mg. 5 phần = 2.100 mg.
    const over = evaluate(day({ sang: [item('mon-man', 2)], trua: [item('mon-man', 2)], toi: [item('mon-man')] }), profile)
    expect(over.hard.map((i) => i.key)).toEqual(['sodium'])
    expect(over.hard[0]!.text).toMatch(/2\.100.*2\.000/)
    expect(evaluate(day({ sang: [item('mon-man', 2)], trua: [item('mon-man', 2)] }), profile).hard).toEqual([])
  })

  test('tiểu đường: một bữa quá 40% của trần cũng là vi phạm, dù cả ngày chưa tới trần', () => {
    // Nam 2.390 kcal: trần 298,75g mỗi ngày, 119,5g mỗi bữa.
    const profile = person({ conditions: ['tieu-duong'] })
    const report = evaluate(day({ trua: [item('com-dia', 1.5)], toi: [item('com-dia', 0.5)] }), profile)
    expect(report.hard.map((i) => i.key)).toEqual(['carb-trua'])
    expect(report.hard[0]!.text).toMatch(/bữa trưa/i)
  })

  test('gout: tổng thịt cá quá 150g', () => {
    const report = evaluate(day({ trua: [item('thit-nuong')], toi: [item('thit-nuong')] }), person({ conditions: ['gout'] }))
    expect(report.hard.map((i) => i.key)).toContain('meat')
  })

  test('món không hợp hồ sơ được nêu riêng theo tên món', () => {
    const report = evaluate(day({ trua: [item('thit-nuong')] }), person({ vegan: true }))
    expect(report.hard).toEqual([{ key: 'mon', text: expect.stringMatching(/^thit-nuong: Không thuần chay/) }])
  })
})

describe('mục tiêu mềm', () => {
  test('thiếu calo, đạm và xơ thì nói rõ thiếu bao nhiêu', () => {
    const report = evaluate(day({ sang: [item('com-dia')], trua: [item('com-dia')], toi: [item('com-dia')] }), person())
    expect(report.soft.map((i) => i.key)).toEqual(expect.arrayContaining(['kcal', 'protein', 'fiber']))
    expect(report.soft.find((i) => i.key === 'kcal')!.text).toMatch(/thiếu.*1\.190 kcal/i)
  })

  test('chưa đủ 3 bữa thì nói vậy, không báo thiếu calo và không khen', () => {
    const report = evaluate(day({ trua: [item('com-dia')] }), person())
    expect(report.soft.map((i) => i.key)).toEqual(['incomplete'])
    expect(report.good).toEqual([])
  })

  test('người không bệnh ăn mặn chỉ bị nhắc, không phải vi phạm cứng', () => {
    const report = evaluate(day({ trua: [item('mon-man', 3)] }), person())
    expect(report.hard).toEqual([])
    expect(report.soft.map((i) => i.key)).toContain('sodium')
  })

  test('nguyên liệu thiếu số liệu thì nói tổng chưa đủ', () => {
    const report = evaluate(day({ trua: [item('la-luoc')] }), person())
    expect(report.soft.find((i) => i.key === 'missing')!.text).toMatch(/la/)
  })
})

test('có nguyên liệu chưa rõ số liệu thì không khen ít muối, ít đường, ít béo, ít thịt cá', () => {
  const profile = person({ conditions: ['huyet-ap', 'tieu-duong', 'mo-mau', 'gout'] })
  const meals = { sang: [item('com-dia', 0.5)], trua: [item('com-dia', 0.5)], toi: [item('com-dia', 0.5)] }
  expect(evaluate(day(meals), profile).good).toEqual(['Ít muối', 'Ít đường', 'Ít béo bão hoà', 'Ít thịt cá'])
  expect(evaluate(day({ ...meals, phu: [item('la-luoc')] }), profile).good).toEqual([])
})

test('bữa đã nấu giữ lượng muối của lúc nấu, dù sau đó mới khai bệnh', () => {
  const plan = day({ sang: [item('mon-man')], trua: [item('mon-man')] })
  plan.sang.cooked = {}
  plan.sang.cookedFor = []
  // Bữa sáng nấu lúc chưa có bệnh: đủ 700 mg. Bữa trưa sắp nấu được giảm còn 420 mg.
  expect(evaluate(plan, person({ conditions: ['huyet-ap'] })).total.sodium).toBeCloseTo(1120)
})

test('điểm đạt được nêu ngắn gọn, đúng với bệnh', () => {
  const profile = person({ conditions: ['huyet-ap', 'gout'] })
  const report = evaluate(day({ sang: [item('com-dia', 2)], trua: [item('com-dia', 2), item('thit-nuong')], toi: [item('com-dia', 1.5)] }), profile)
  expect(report.good).toEqual(expect.arrayContaining(['Ít muối', 'Ít thịt cá']))
})
