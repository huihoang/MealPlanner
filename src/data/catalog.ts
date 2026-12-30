import type { Catalog, Ingredient, Recipe } from '../domain/types'
import { INGREDIENTS } from './ingredients'
import { RECIPES } from './recipes'

export interface Customization {
  customIngredients?: Ingredient[]
  /** Món tự thêm, và món có sẵn đã sửa (cùng id với món gốc). */
  customRecipes?: Recipe[]
  /** Giá người dùng sửa, theo đơn vị bán. */
  prices?: Record<string, number>
}

export function buildCatalog({ customIngredients = [], customRecipes = [], prices = {} }: Customization = {}): Catalog {
  const ingredients = new Map<string, Ingredient>()
  for (const ingredient of [...INGREDIENTS, ...customIngredients]) {
    const price = prices[ingredient.id]
    ingredients.set(ingredient.id, price === undefined ? ingredient : { ...ingredient, sell: { ...ingredient.sell, price } })
  }
  return { ingredients, recipes: new Map([...RECIPES, ...customRecipes].map((recipe) => [recipe.id, recipe])) }
}

const BUILT_IN = new Set(RECIPES.map((recipe) => recipe.id))
export const isBuiltInRecipe = (id: string) => BUILT_IN.has(id)
