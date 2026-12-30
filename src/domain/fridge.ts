import { adjustedItems, grossGrams } from './nutrition'
import type { Catalog, Condition, Fridge, Meal } from './types'

/** Dưới mức này coi như hết. */
const LEFTOVER_EPS = 0.5

/** Gram mua về cần cho một bữa, gộp theo nguyên liệu, tính cả gia vị. */
export function mealNeeds(meal: Meal, catalog: Catalog, conditions: Condition[]): Map<string, number> {
  const needs = new Map<string, number>()
  for (const { recipeId, portion } of meal.items) {
    const recipe = catalog.recipes.get(recipeId)
    if (!recipe) continue
    for (const { id, g } of adjustedItems(recipe, catalog, conditions)) {
      const ingredient = catalog.ingredients.get(id)
      if (ingredient) needs.set(id, (needs.get(id) ?? 0) + grossGrams(ingredient, g * portion))
    }
  }
  return needs
}

/** Trừ nguyên liệu khỏi tủ. `used` là lượng thực đã trừ, để hoàn tác đúng. */
export function cookMeal(fridge: Fridge, needs: Map<string, number>, staples: ReadonlySet<string>): { fridge: Fridge; used: Record<string, number> } {
  const next: Fridge = { ...fridge }
  const used: Record<string, number> = {}
  for (const [id, need] of needs) {
    const have = next[id]?.grams
    if (staples.has(id) || have == null) continue
    const taken = Math.min(have, need)
    used[id] = taken
    if (have - taken > LEFTOVER_EPS) next[id] = { grams: have - taken }
    else {
      used[id] = have
      delete next[id]
    }
  }
  return { fridge: next, used }
}

export function addToFridge(fridge: Fridge, id: string, grams: number): Fridge {
  const current = fridge[id]
  if (current?.grams === null) return fridge
  return { ...fridge, [id]: { grams: (current?.grams ?? 0) + grams } }
}

/** Trong tủ còn ít nhất chừng này. Không rõ lượng thì coi như còn. */
export function fridgeHolds(fridge: Fridge, id: string, grams: number): boolean {
  const have = fridge[id]?.grams
  return have === null || (have ?? 0) >= grams - LEFTOVER_EPS
}

export function takeFromFridge(fridge: Fridge, id: string, grams: number): Fridge {
  return cookMeal(fridge, new Map([[id, grams]]), new Set()).fridge
}

export function uncookMeal(fridge: Fridge, used: Record<string, number>): Fridge {
  return Object.entries(used).reduce((next, [id, grams]) => addToFridge(next, id, grams), fridge)
}

/** Phần còn lại trong tủ sau khi để dành cho các bữa sắp nấu. */
export function reserve(fridge: Fridge, meals: Map<string, number>[]): Fridge {
  return meals.reduce((next, needs) => cookMeal(next, needs, new Set()).fridge, fridge)
}
