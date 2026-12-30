import type { Catalog, Ingredient, Nutrients, Profile, Recipe } from '../../src/domain/types'

export const TODAY = new Date(2026, 11, 28)

export function nutrients(overrides: Partial<Nutrients> = {}): Nutrients {
  return { kcal: 0, protein: 0, carb: 0, sugar: 0, fat: 0, satFat: 0, fiber: 0, sodium: 0, ...overrides }
}

export function ingredient(id: string, overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id, name: id, aisle: 'do-kho', edible: 1, sell: { label: '100g', grams: 100, price: 1000 },
    nutrition: nutrients(), animal: false, allergens: [], purine: 'thap', source: 'test', ...overrides,
  }
}

export function recipe(id: string, items: [string, number][], overrides: Partial<Recipe> = {}): Recipe {
  return {
    id, name: id, role: 'man', slots: ['trua', 'toi'], minutes: 10,
    items: items.map(([ingredientId, g]) => ({ id: ingredientId, g })), steps: ['Nấu.'], ...overrides,
  }
}

export function catalogOf(ingredients: Ingredient[], recipes: Recipe[] = []): Catalog {
  return { ingredients: new Map(ingredients.map((i) => [i.id, i])), recipes: new Map(recipes.map((r) => [r.id, r])) }
}

/** Nam 35 tuổi, 170cm, 65kg, vận động vừa. */
export function person(overrides: Partial<Profile> = {}): Profile {
  return {
    birthYear: 1991, sex: 'nam', heightCm: 170, weightKg: 65, activity: 'vua', conditions: [], goal: 'giu-can',
    vegan: false, avoidAllergens: [], avoidIngredients: [], specialCare: false, snacks: true, ...overrides,
  }
}
