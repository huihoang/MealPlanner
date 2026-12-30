import type { Targets } from '../targets'
import { V } from './pool'

/** Một vi phạm cứng nặng hơn mọi thứ khác trong bữa ăn bình thường, để bộ tìm kiếm luôn tránh trước. */
const HARD = 10_000

/** Chừa một chút dưới giới hạn cứng để sai số làm tròn không bao giờ thành vượt. */
const MARGIN = 0.998

export interface Limits {
  kcal: number
  protein: number
  fiber: number
  carb: { min: number; max: number }
  fat: { min: number; max: number }
  sodiumMax: number
  sodiumHard: boolean
  sodiumAim: number
  sugarMax: number
  sugarHard: boolean
  /** `Infinity` nghĩa là không giới hạn. */
  satFat: number
  carbDay: number
  carbMeal: number
  meat: number
}

export function toLimits(t: Targets): Limits {
  const cap = (value: number | null | undefined) => (value == null ? Infinity : value * MARGIN)
  return {
    kcal: t.kcal, protein: t.protein, fiber: t.fiber, carb: t.carb, fat: t.fat,
    sodiumMax: t.sodium.max * MARGIN, sodiumHard: t.sodium.hard, sodiumAim: t.sodium.aim ?? t.sodium.max,
    sugarMax: t.addedSugar.max * MARGIN, sugarHard: t.addedSugar.hard,
    satFat: cap(t.satFatMax), carbDay: cap(t.carbCap?.day), carbMeal: cap(t.carbCap?.meal), meat: cap(t.meatCap),
  }
}

const over = (value: number, max: number) => (value > max ? value / max - 1 : 0)
const under = (value: number, min: number) => (value < min ? 1 - value / min : 0)
const breach = (excess: number) => (excess > 0 ? HARD * (1 + excess) : 0)
/**
 * Lệch calo hoặc thiếu đạm: gần tới mốc 10% thì phạt dốc, chạm mốc thì nặng hơn mọi chuyện lặp món hay giá tiền,
 * vì đó là điều app hứa với người dùng.
 */
const miss = (ratio: number) => 100 * ratio + (ratio > 0.07 ? 1500 * (ratio - 0.07) : 0) + (ratio > 0.095 ? 400 : 0)

/** Tỉ lệ năng lượng dễ chịu của sáng, trưa, tối. */
const MEAL_SHARE = [[0.18, 0.35], [0.25, 0.45], [0.22, 0.42]] as const

/**
 * Điểm phạt riêng cho các giới hạn cứng: 0 nghĩa là không vượt gì.
 * Muốn biết một ngày có an toàn không thì hỏi hàm này, đừng nhìn tổng điểm: điểm thưởng có thể kéo tổng xuống.
 */
export function hardPenalty(total: Float64Array, mealCarb: Float64Array, l: Limits): number {
  let score = breach(over(total[V.carb]!, l.carbDay)) + breach(over(total[V.satFat]!, l.satFat)) + breach(over(total[V.meat]!, l.meat))
  for (let meal = 0; meal < 4; meal++) score += breach(over(mealCarb[meal]!, l.carbMeal))
  if (l.sodiumHard) score += breach(over(total[V.sodium]!, l.sodiumMax))
  if (l.sugarHard) score += breach(over(total[V.addedSugar]!, l.sugarMax))
  return score
}

/** Điểm dinh dưỡng của một ngày, càng thấp càng tốt. */
export function scoreNutrition(total: Float64Array, mealKcal: Float64Array, mealCarb: Float64Array, l: Limits, balanced: boolean): number {
  const sodium = total[V.sodium]!

  let score = hardPenalty(total, mealCarb, l)
  if (!l.sodiumHard) score += 300 * over(sodium, l.sodiumMax)
  if (!l.sugarHard) score += 30 * over(total[V.addedSugar]!, l.sugarMax)

  score += miss(Math.abs(total[V.kcal]! / l.kcal - 1)) + miss(under(total[V.protein]!, l.protein))
  score += 70 * under(total[V.fiber]!, l.fiber)
  score += 80 * (under(total[V.carb]!, l.carb.min) + over(total[V.carb]!, l.carb.max))
  score += 80 * (under(total[V.fat]!, l.fat.min) + over(total[V.fat]!, l.fat.max))
  if (l.sodiumHard) score += 40 * over(sodium, l.sodiumAim)

  if (balanced) {
    for (let meal = 0; meal < 3; meal++) {
      const share = mealKcal[meal]! / l.kcal
      const [low, high] = MEAL_SHARE[meal]!
      if (share < low) score += 60 * (low - share)
      if (share > high) score += 60 * (share - high)
    }
  }
  return score
}
