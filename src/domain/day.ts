import { num } from './format'
import { addDish, dishCost, dishNutrition, emptyDish, UNKNOWN_DISH, type Dish } from './nutrition'
import { SOFT } from './rules'
import { checkRecipe } from './suitability'
import type { Targets } from './targets'
import { ALL_SLOTS, MAIN_SLOTS, type Catalog, type DayPlan, type Meal, type MealSlot, type Profile } from './types'

export const SLOT_LABEL: Record<MealSlot, string> = { sang: 'Sáng', trua: 'Trưa', toi: 'Tối', phu: 'Bữa phụ' }

export interface Issue {
  key: string
  text: string
}

export interface DayReport {
  total: Dish
  /** Tiền theo lượng thực dùng, khác với tiền phải mua ở mục Đi chợ. */
  cost: number
  /** Vượt giới hạn của bệnh, hoặc có món không hợp hồ sơ. Thực đơn tự tạo không bao giờ có. */
  hard: Issue[]
  /** Chưa đạt mục tiêu. */
  soft: Issue[]
  good: string[]
}

export interface DayContext {
  profile: Profile | null
  targets: Targets | null
  catalog: Catalog
}

export function emptyDay(): DayPlan {
  return { sang: { items: [] }, trua: { items: [] }, toi: { items: [] }, phu: { items: [] } }
}

/** Bữa đã nấu thì tính theo công thức của lúc nấu, không theo bệnh mới khai sau đó. */
const conditionsOf = (meal: Meal, { profile }: DayContext) => meal.cookedFor ?? profile?.conditions ?? []

export function mealNutrition(meal: Meal, ctx: DayContext): Dish {
  return meal.items.reduce((sum, item) => {
    const recipe = ctx.catalog.recipes.get(item.recipeId)
    return addDish(sum, recipe ? dishNutrition(recipe, item.portion, ctx.catalog, conditionsOf(meal, ctx)) : { ...emptyDish(), missing: [UNKNOWN_DISH] })
  }, emptyDish())
}

export function mealCost(meal: Meal, ctx: DayContext): number {
  return meal.items.reduce((sum, item) => {
    const recipe = ctx.catalog.recipes.get(item.recipeId)
    return recipe ? sum + dishCost(recipe, item.portion, ctx.catalog, conditionsOf(meal, ctx)) : sum
  }, 0)
}

/** Sai số làm tròn của phép cộng số thực, không phải nới giới hạn. */
const EPS = 1e-6

export function evaluateDay(day: DayPlan, ctx: DayContext): DayReport {
  const { profile, targets, catalog } = ctx
  const meals = Object.fromEntries(ALL_SLOTS.map((slot) => [slot, mealNutrition(day[slot], ctx)])) as Record<MealSlot, Dish>
  const total = ALL_SLOTS.reduce((sum, slot) => addDish(sum, meals[slot]), emptyDish())
  const cost = ALL_SLOTS.reduce((sum, slot) => sum + mealCost(day[slot], ctx), 0)
  const report: DayReport = { total, cost, hard: [], soft: [], good: [] }

  const filled = ALL_SLOTS.filter((slot) => day[slot].items.length > 0)
  if (!profile || !targets || filled.length === 0) return report
  const { hard, soft, good } = report

  for (const item of filled.flatMap((slot) => day[slot].items)) {
    const recipe = catalog.recipes.get(item.recipeId)
    if (!recipe) continue
    for (const reason of checkRecipe(recipe, profile, targets, catalog).reasons) hard.push({ key: 'mon', text: `${recipe.name}: ${reason}` })
  }

  // Giới hạn trên
  if (total.sodium > targets.sodium.max + EPS) {
    const issue = { key: 'sodium', text: `Muối: ${num(total.sodium, 0)} mg natri, quá mức ${num(targets.sodium.max, 0)} mg` }
    ;(targets.sodium.hard ? hard : soft).push(issue)
  }
  if (total.addedSugar > targets.addedSugar.max + EPS) {
    const issue = { key: 'addedSugar', text: `Đường thêm vào: ${num(total.addedSugar)} g, quá mức ${num(targets.addedSugar.max)} g` }
    ;(targets.addedSugar.hard ? hard : soft).push(issue)
  }
  if (targets.carbCap) {
    if (total.carb > targets.carbCap.day + EPS) {
      hard.push({ key: 'carb', text: `Tinh bột đường cả ngày: ${num(total.carb, 0)} g, quá mức ${num(targets.carbCap.day, 0)} g` })
    }
    for (const slot of filled) {
      if (meals[slot].carb > targets.carbCap.meal + EPS) {
        const name = slot === 'phu' ? 'Bữa phụ' : `Bữa ${SLOT_LABEL[slot].toLowerCase()}`
        hard.push({ key: `carb-${slot}`, text: `${name}: ${num(meals[slot].carb, 0)} g tinh bột đường, quá mức ${num(targets.carbCap.meal, 0)} g một bữa` })
      }
    }
  }
  if (targets.satFatMax !== null && total.satFat > targets.satFatMax + EPS) {
    hard.push({ key: 'satFat', text: `Béo bão hoà: ${num(total.satFat)} g, quá mức ${num(targets.satFatMax)} g` })
  }
  if (targets.meatCap !== null && total.meat > targets.meatCap + EPS) {
    hard.push({ key: 'meat', text: `Thịt cá: ${num(total.meat, 0)} g, quá mức ${num(targets.meatCap, 0)} g` })
  }
  if (total.kcal > targets.kcal * (1 + SOFT.kcalTolerance)) {
    soft.push({ key: 'kcal', text: `Dư ${num(total.kcal - targets.kcal, 0)} kcal so với mục tiêu` })
  }
  if (total.missing.length > 0) {
    soft.push({ key: 'missing', text: `Chưa có số liệu dinh dưỡng của ${total.missing.join(', ')}, nên tổng thực tế cao hơn` })
  }

  if (MAIN_SLOTS.some((slot) => day[slot].items.length === 0)) {
    soft.push({ key: 'incomplete', text: 'Chưa đủ 3 bữa chính, nên chưa so được với mục tiêu cả ngày' })
    return report
  }

  // Mức tối thiểu
  if (total.kcal < targets.kcal * (1 - SOFT.kcalTolerance)) {
    soft.push({ key: 'kcal', text: `Thiếu ${num(targets.kcal - total.kcal, 0)} kcal so với mục tiêu` })
  }
  if (total.protein < targets.protein * SOFT.proteinMin) {
    soft.push({ key: 'protein', text: `Thiếu ${num(targets.protein - total.protein, 0)} g đạm` })
  } else {
    good.push('Đủ đạm')
  }
  if (total.fiber < targets.fiber) {
    soft.push({ key: 'fiber', text: `Chất xơ: ${num(total.fiber, 0)} g, nên đạt ${num(targets.fiber, 0)} g` })
  } else {
    good.push('Đủ chất xơ')
  }
  for (const [key, label] of [['carb', 'Tinh bột đường'], ['fat', 'Chất béo']] as const) {
    const { min, max } = targets[key]
    const amount = Math.round(total[key])
    if (amount < min) soft.push({ key, text: `${label}: ${num(amount, 0)} g, hơi thấp so với ${num(min, 0)}–${num(max, 0)} g` })
    if (amount > max && !hard.some((i) => i.key === key)) {
      soft.push({ key, text: `${label}: ${num(amount, 0)} g, hơi cao so với ${num(min, 0)}–${num(max, 0)} g` })
    }
  }
  const { aim } = targets.sodium
  if (aim !== undefined && total.sodium > aim && total.sodium <= targets.sodium.max) {
    soft.push({ key: 'sodium-aim', text: `Muối: ${num(total.sodium, 0)} mg natri, dưới trần ${num(targets.sodium.max, 0)} nhưng chưa về mức tốt hơn là ${num(aim, 0)} mg` })
  }
  // Còn thứ chưa có số liệu thì tổng thật cao hơn, không khẳng định là ít được.
  if (total.missing.length > 0) return report
  if (total.sodium <= (aim ?? targets.sodium.max)) good.push('Ít muối')
  if (targets.carbCap && !hard.some((i) => i.key.startsWith('carb') || i.key === 'addedSugar')) good.push('Ít đường')
  if (targets.satFatMax !== null && total.satFat <= targets.satFatMax) good.push('Ít béo bão hoà')
  if (targets.meatCap !== null && total.meat <= targets.meatCap) good.push('Ít thịt cá')

  return report
}
