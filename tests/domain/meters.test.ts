import { describe, expect, test } from 'vitest'
import { emptyDay, evaluateDay } from '../../src/domain/day'
import { nutrientMeters, type NutrientMeter } from '../../src/domain/meters'
import { computeTargets } from '../../src/domain/targets'
import type { Condition, Nutrients } from '../../src/domain/types'
import { catalogOf, ingredient, nutrients, person, recipe, TODAY } from './fixtures'

/** Ngày có đúng tổng dinh dưỡng này, mặc định chia đều ba bữa. Phần 0 là bữa còn trống. */
function metersOf(total: Partial<Nutrients>, conditions: Condition[] = [], [sang, trua, toi]: [number, number, number] = [1, 1, 1], unknown: string[] = []) {
  const food = ingredient('do-an', { nutrition: nutrients(total) })
  const meal = (portion: number) => ({ items: portion > 0 ? [{ recipeId: 'mon', portion }] : [] })
  const profile = person({ conditions })
  const targets = computeTargets(profile, TODAY)
  const day = { ...emptyDay(), sang: meal(sang), trua: meal(trua), toi: meal(toi) }
  const ingredients = [food, ...unknown.map((id) => ingredient(id, { nutrition: null }))]
  const dish = recipe('mon', [['do-an', 100 / 3], ...unknown.map((id): [string, number] => [id, 20])])
  const report = evaluateDay(day, { profile, targets, catalog: catalogOf(ingredients, [dish]) })
  const list = nutrientMeters(report, targets)
  return { targets, list, get: (key: string): NutrientMeter => list.find((m) => m.key === key)! }
}

describe('nutrientMeters', () => {
  test('chỉ thêm béo bão hoà và thịt cá khi bệnh cần theo dõi', () => {
    const base = ['kcal', 'protein', 'carb', 'fat', 'fiber', 'sodium', 'addedSugar']
    expect(metersOf({}).list.map((m) => m.key)).toEqual(base)
    expect(metersOf({}, ['mo-mau', 'gout']).list.map((m) => m.key)).toEqual([...base, 'satFat', 'meat'])
  })

  test('đạt, thiếu, vượt đều nói bằng chữ và khớp với đánh giá của ngày', () => {
    const { targets, get } = metersOf({ kcal: 2400, protein: 20, fiber: 60, sodium: 2600, carb: 300, fat: 70 })
    // (10×65 + 6,25×170 − 5×35 + 5) × 1,55 = 2.391 kcal; 15% năng lượng từ đạm = 90 g
    expect([targets.kcal, targets.protein]).toEqual([2390, 90])
    expect(get('kcal')).toMatchObject({ state: 'ok', text: '2.400 kcal', aim: 'khoảng 2.390 kcal', verdict: 'Đạt' })
    expect(get('protein')).toMatchObject({ state: 'notice', verdict: 'Thiếu 70 g' })
    expect(get('fiber')).toMatchObject({ state: 'ok', verdict: 'Đạt' })
    expect(get('sodium')).toMatchObject({ state: 'notice', verdict: 'Dư 600 mg', aim: 'dưới 2.000 mg' })
  })

  test('năng lượng và đạm chấp nhận xê dịch 10%, còn thiếu dư thì tính so với mục tiêu như ở thẻ ngày', () => {
    const near = metersOf({ kcal: 2200, protein: 85 })
    expect(near.get('protein')).toMatchObject({ state: 'ok', text: '85 g', aim: 'khoảng 90 g trở lên', verdict: 'Đạt' })
    expect(near.get('protein').fill).toBeGreaterThan(near.get('protein').zone[0])
    expect(near.get('kcal').verdict).toBe('Đạt')
    expect(metersOf({ kcal: 2000 }).get('kcal')).toMatchObject({ state: 'notice', verdict: 'Thiếu 390 kcal' })
    expect(metersOf({ kcal: 2700 }).get('kcal')).toMatchObject({ state: 'notice', verdict: 'Dư 310 kcal' })
  })

  test('mới có bữa sáng thì chất còn thiếu ghi là chưa đủ bữa, không ghi là đạt', () => {
    const { get } = metersOf({ kcal: 1200, protein: 60, fiber: 6, sodium: 1500 }, [], [1, 0, 0])
    for (const key of ['kcal', 'protein', 'carb', 'fat', 'fiber']) expect(get(key), key).toMatchObject({ state: 'notice', verdict: 'Chưa đủ bữa' })
    expect(get('sodium')).toMatchObject({ state: 'ok', verdict: 'Đạt' })
  })

  test('có nguyên liệu chưa rõ số liệu thì chỉ kết luận điều chắc chắn', () => {
    const { get } = metersOf({ kcal: 2400, protein: 100, fiber: 10, carb: 300, fat: 70, sodium: 750 }, ['huyet-ap'], [1, 1, 1], ['la'])
    for (const key of ['kcal', 'carb', 'fat', 'fiber', 'sodium', 'addedSugar']) expect(get(key), key).toMatchObject({ state: 'notice', verdict: 'Chưa tính hết' })
    // Đạm chỉ có thể nhiều hơn số đã cộng, nên đủ là đủ thật.
    expect(get('protein')).toMatchObject({ state: 'ok', verdict: 'Đạt' })
    expect(metersOf({ sodium: 2600 }, ['huyet-ap'], [1, 1, 1], ['la']).get('sodium')).toMatchObject({ state: 'over', verdict: 'Dư 600 mg' })
  })

  test('vượt giới hạn của bệnh thì là mức nặng nhất', () => {
    expect(metersOf({ sodium: 2600 }, ['huyet-ap']).get('sodium').state).toBe('over')
    expect(metersOf({ carb: 400 }, ['tieu-duong']).get('carb').state).toBe('over')
  })

  test('một bữa quá nhiều tinh bột thì không ghi là đạt, dù tổng cả ngày vẫn trong mức', () => {
    const spread = metersOf({ carb: 270 }, ['tieu-duong'])
    expect(spread.get('carb')).toMatchObject({ state: 'ok', verdict: 'Đạt' })
    const lopsided = metersOf({ carb: 270 }, ['tieu-duong'], [0.5, 2, 0.5])
    expect(lopsided.get('carb')).toMatchObject({ state: 'over', verdict: 'Một bữa quá nhiều' })
  })

  test('vạch và vùng nên đạt nằm trong thang 0–1, kể cả khi vượt xa', () => {
    for (const total of [{}, { kcal: 9000, protein: 400, carb: 900, fat: 300, fiber: 200, sodium: 20000 }]) {
      for (const meter of metersOf(total, ['mo-mau', 'gout']).list) {
        for (const value of [meter.fill, meter.zone[0], meter.zone[1]]) {
          expect(value).toBeGreaterThanOrEqual(0)
          expect(value).toBeLessThanOrEqual(1)
        }
        expect(meter.zone[0]).toBeLessThan(meter.zone[1])
      }
    }
  })
})
