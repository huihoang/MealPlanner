import { SALT_FACTOR, SUGAR_FACTOR } from './rules'
import type { Catalog, Condition, Ingredient, Nutrients, NutrientKey, Recipe } from './types'

export const NUTRIENT_KEYS: NutrientKey[] = ['kcal', 'protein', 'carb', 'sugar', 'fat', 'satFat', 'fiber', 'sodium']

/** Chỉ gặp khi dữ liệu bị sửa ngoài app. Không để lộ mã nội bộ ra màn hình. */
export const UNKNOWN_INGREDIENT = 'nguyên liệu không còn trong app'
export const UNKNOWN_DISH = 'món không còn trong app'

export interface AdjustedItem {
  id: string
  /** Gram phần ăn được sau khi app giảm mặn, giảm đường. */
  g: number
  original: number
  reduced: boolean
}

export type Dish = Nutrients & {
  /** Gram đường thêm vào (đường, mật ong), không tính đường có sẵn trong thực phẩm. */
  addedSugar: number
  /** Gram thịt, cá, hải sản. */
  meat: number
  /** Tên nguyên liệu chưa có số liệu dinh dưỡng, nên tổng đang thiếu phần của chúng. */
  missing: string[]
}

export function emptyDish(): Dish {
  return { kcal: 0, protein: 0, carb: 0, sugar: 0, fat: 0, satFat: 0, fiber: 0, sodium: 0, addedSugar: 0, meat: 0, missing: [] }
}

export function addDish(a: Dish, b: Dish): Dish {
  const sum = emptyDish()
  for (const key of NUTRIENT_KEYS) sum[key] = a[key] + b[key]
  sum.addedSugar = a.addedSugar + b.addedSugar
  sum.meat = a.meat + b.meat
  sum.missing = [...new Set([...a.missing, ...b.missing])]
  return sum
}

function factorFor(ingredient: Ingredient | undefined, conditions: Condition[]): number {
  let factor = 1
  for (const condition of conditions) {
    if (ingredient?.salty) factor *= SALT_FACTOR[condition] ?? 1
    if (ingredient?.addedSugar) factor *= SUGAR_FACTOR[condition] ?? 1
  }
  return factor
}

/** Định lượng cho 1 phần, đã giảm mặn hoặc giảm đường theo bệnh. */
export function adjustedItems(recipe: Recipe, catalog: Catalog, conditions: Condition[]): AdjustedItem[] {
  return recipe.items.map(({ id, g }) => {
    const factor = factorFor(catalog.ingredients.get(id), conditions)
    return { id, g: g * factor, original: g, reduced: factor < 1 }
  })
}

export function dishNutrition(recipe: Recipe, portion: number, catalog: Catalog, conditions: Condition[]): Dish {
  const dish = emptyDish()
  for (const item of adjustedItems(recipe, catalog, conditions)) {
    const ingredient = catalog.ingredients.get(item.id)
    const amount = item.g * portion
    if (ingredient?.meat) dish.meat += amount
    if (!ingredient?.nutrition) {
      dish.missing.push(ingredient?.name ?? UNKNOWN_INGREDIENT)
      continue
    }
    for (const key of NUTRIENT_KEYS) dish[key] += (ingredient.nutrition[key] * amount) / 100
    if (ingredient.addedSugar) dish.addedSugar += (ingredient.nutrition.sugar * amount) / 100
  }
  return dish
}

/** Gram phải mua để có từng này gram ăn được. */
export function grossGrams(ingredient: Ingredient, edibleGrams: number): number {
  return edibleGrams / ingredient.edible
}

export function pricePerGram(ingredient: Ingredient): number {
  return ingredient.sell.price / ingredient.sell.grams
}

/** Giá theo lượng thực dùng, tính cả phần vỏ, xương bỏ đi. */
export function dishCost(recipe: Recipe, portion: number, catalog: Catalog, conditions: Condition[]): number {
  return adjustedItems(recipe, catalog, conditions).reduce((sum, item) => {
    const ingredient = catalog.ingredients.get(item.id)
    return ingredient ? sum + grossGrams(ingredient, item.g * portion) * pricePerGram(ingredient) : sum
  }, 0)
}
