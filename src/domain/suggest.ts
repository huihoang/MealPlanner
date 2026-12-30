import { adjustedItems, grossGrams } from './nutrition'
import { checkRecipe, isSuitable, type Suitability } from './suitability'
import type { Targets } from './targets'
import type { Catalog, Fridge, Profile, Recipe, Role } from './types'

export interface Suggestion {
  recipe: Recipe
  /** Phần còn thiếu, gram mua về. */
  missing: { id: string; grams: number }[]
  /** Rau gia vị không có trong tủ, nhưng bỏ đi vẫn nấu được. */
  skippable: string[]
  /** Nguyên liệu có trong tủ mà món này dùng. */
  uses: string[]
  fit: Suitability
}

export interface SuggestInput {
  catalog: Catalog
  fridge: Fridge
  staples: ReadonlySet<string>
  profile: Profile | null
  targets: Targets | null
  /** Hiện cả món không hợp hồ sơ, hoặc chưa xét được vì thiếu dữ liệu. */
  showAll: boolean
}

/** Có từng này phần của lượng cần thì vẫn nấu được, khỏi báo thiếu. */
const ENOUGH = 0.85
const MAX_MISSING = 2
/** Rau gia vị chỉ để thơm, và chữ trong tên món cho biết món đó không thể thiếu nó: "ức gà sả chanh". */
const GARNISH: Record<string, string> = { 'hanh-la': 'hành', 'ngo-ri': 'ngò', 'rau-thom': 'rau thơm', ot: 'ớt', chanh: 'chanh' }
const GARNISH_MAX_GRAMS = 15
const ROLE_ORDER: Role[] = ['du-bua', 'man', 'rau-canh', 'phu', 'tinh-bot']

export function suggestRecipes({ catalog, fridge, staples, profile, targets, showAll }: SuggestInput): { ready: Suggestion[]; almost: Suggestion[] } {
  const suggestions: Suggestion[] = []
  for (const recipe of catalog.recipes.values()) {
    if (recipe.deleted) continue
    const missing: Suggestion['missing'] = []
    const uses: string[] = []
    const skippable: string[] = []
    for (const { id, g } of adjustedItems(recipe, catalog, profile?.conditions ?? [])) {
      const ingredient = catalog.ingredients.get(id)
      if (!ingredient || staples.has(id)) continue
      const need = grossGrams(ingredient, g)
      const stock = fridge[id]
      const have = stock ? (stock.grams ?? Infinity) : 0
      if (have > 0) uses.push(id)
      if (have >= need * ENOUGH) continue
      const word = GARNISH[id]
      if (word && g <= GARNISH_MAX_GRAMS && !recipe.name.toLowerCase().includes(word)) skippable.push(id)
      else missing.push({ id, grams: Math.round(need - have) })
    }
    if (uses.length === 0 || missing.length > MAX_MISSING) continue
    const fit = checkRecipe(recipe, profile, targets, catalog)
    if (isSuitable(fit) || showAll) suggestions.push({ recipe, missing, skippable, uses, fit })
  }
  suggestions.sort(
    (a, b) =>
      a.missing.length - b.missing.length ||
      ROLE_ORDER.indexOf(a.recipe.role) - ROLE_ORDER.indexOf(b.recipe.role) ||
      b.uses.length - a.uses.length ||
      a.recipe.name.localeCompare(b.recipe.name, 'vi'),
  )
  return { ready: suggestions.filter((s) => s.missing.length === 0), almost: suggestions.filter((s) => s.missing.length > 0) }
}
