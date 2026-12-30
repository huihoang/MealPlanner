import { describe, expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { INGREDIENTS } from '../../src/data/ingredients'
import { dateRange } from '../../src/domain/dates'
import { evaluateDay } from '../../src/domain/day'
import { generatePlan } from '../../src/domain/planner'
import { makeRng } from '../../src/domain/rng'
import { computeTargets, goalBlocks } from '../../src/domain/targets'
import type { Condition, Fridge, Goal, Profile } from '../../src/domain/types'
import { person, TODAY } from './fixtures'

const catalog = buildCatalog()
const staples = new Set(INGREDIENTS.filter((i) => i.staple).map((i) => i.id))
const dates = dateRange('2026-12-29', 7)

/** Tủ đầy một nửa số nguyên liệu app biết: điểm thưởng dùng đồ có sẵn ở mức cao nhất. */
function stockedFridge(seed: number): Fridge {
  const rng = makeRng(seed)
  return Object.fromEntries(INGREDIENTS.filter(() => rng() < 0.5).map((i) => [i.id, { grams: rng() < 0.2 ? null : Math.round(20 + rng() * 300) }]))
}

const CONDITIONS: Condition[] = ['tieu-duong', 'huyet-ap', 'gout', 'mo-mau']
const GOALS: Goal[] = ['giu-can', 'giam-can', 'tang-co']
const conditionSets = Array.from({ length: 16 }, (_, bits) => CONDITIONS.filter((_c, i) => bits & (1 << i)))

const BODIES: Partial<Profile>[] = [
  { birthYear: 1966, sex: 'nu', heightCm: 152, weightKg: 58, activity: 'nhe' },
  { birthYear: 1999, sex: 'nam', heightCm: 176, weightKg: 82, activity: 'nhieu' },
  { birthYear: 1981, sex: 'nam', heightCm: 166, weightKg: 68, activity: 'vua', avoidAllergens: ['tom-cua', 'sua'] },
]

describe.each(conditionSets.map((c) => [c.join(' + ') || 'không bệnh', c] as const))('%s', (_name, conditions) => {
  test('mọi mục tiêu, thường và vegan, tủ trống và tủ đầy: không bao giờ vượt giới hạn cứng', () => {
    let seed = 100
    for (const goal of GOALS) {
      for (const vegan of [false, true]) {
        for (const body of BODIES) {
          const profile = person({ ...body, conditions, goal, vegan })
          if (goalBlocks(profile, TODAY)[goal]) continue
          const targets = computeTargets(profile, TODAY)
          seed++
          const fridge = seed % 2 === 0 ? stockedFridge(seed) : {}
          const { plan } = generatePlan({ profile, targets, catalog, dates, keep: {}, fridge, staples, seed })
          for (const date of dates) {
            const { hard } = evaluateDay(plan[date]!, { profile, targets, catalog })
            expect(hard, `${goal} vegan=${vegan} ${body.sex} ${date}`).toEqual([])
          }
        }
      }
    }
  })
})
