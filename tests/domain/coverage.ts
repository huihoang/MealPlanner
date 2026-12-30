import { expect } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { INGREDIENTS } from '../../src/data/ingredients'
import { dateRange } from '../../src/domain/dates'
import { evaluateDay } from '../../src/domain/day'
import { generatePlan } from '../../src/domain/planner'
import { computeTargets, goalBlocks } from '../../src/domain/targets'
import type { Activity, Profile, Sex } from '../../src/domain/types'
import { person, TODAY } from './fixtures'

const catalog = buildCatalog()
const staples = new Set(INGREDIENTS.filter((i) => i.staple).map((i) => i.id))
const dates = dateRange('2026-12-29', 7)
const HEIGHT: Record<Sex, number> = { nam: 168, nu: 156 }

/** Nam nữ × 18, 45, 75 tuổi × BMI 18,5–30 × ít, vừa, nhiều vận động, đến 3.500 kcal (spec 8.3). */
export function bodies(overrides: Partial<Profile>): Profile[] {
  const list: Profile[] = []
  for (const sex of ['nam', 'nu'] as const) {
    for (const age of [18, 45, 75]) {
      for (const bmi of [18.5, 24, 30]) {
        for (const activity of ['it', 'vua', 'nhieu'] satisfies Activity[]) {
          const weightKg = Math.ceil(bmi * (HEIGHT[sex] / 100) ** 2 * 10) / 10
          const profile = person({ birthYear: 2026 - age, sex, heightCm: HEIGHT[sex], weightKg, activity, ...overrides })
          if (goalBlocks(profile, TODAY)[profile.goal]) continue
          if (computeTargets(profile, TODAY).kcal <= 3500) list.push(profile)
        }
      }
    }
  }
  return list
}

/** Đủ 21 bữa, calo lệch không quá 10%, đạm từ 90%, không vượt giới hạn cứng. Trả về mô tả các ngày không đạt. */
export function failures(profile: Profile, seed: number): string[] {
  const targets = computeTargets(profile, TODAY)
  const { plan, blanks } = generatePlan({ profile, targets, catalog, dates, keep: {}, fridge: {}, staples, seed })
  const who = `${profile.sex} ${2026 - profile.birthYear} tuổi ${profile.weightKg}kg ${profile.activity} (${targets.kcal} kcal, ${targets.protein}g đạm)`
  const problems = blanks.map((b) => `${who} ${b.date} ${b.slot} trống: ${b.reason}`)
  for (const date of dates) {
    const { hard, soft } = evaluateDay(plan[date]!, { profile, targets, catalog })
    for (const issue of [...hard, ...soft.filter((i) => i.key === 'kcal' || i.key === 'protein')]) problems.push(`${who} ${date}: ${issue.text}`)
  }
  return problems
}

export function expectCovered(overrides: Partial<Profile>): void {
  const profiles = bodies(overrides)
  expect(profiles.length).toBeGreaterThan(20)
  expect(profiles.flatMap((profile, i) => failures(profile, i + 1))).toEqual([])
}
