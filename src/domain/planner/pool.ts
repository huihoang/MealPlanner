import { dishNutrition, adjustedItems, grossGrams } from '../nutrition'
import { PORTION, PORTION_STEP } from '../rules'
import { ALLERGEN_LABEL, checkRecipe } from '../suitability'
import type { Targets } from '../targets'
import type { Catalog, MealSlot, Profile, Recipe, Role } from '../types'
import type { Market } from './market'

/** Vị trí các chất trong vector dinh dưỡng, để cộng nhanh khi thử hàng nghìn cách xếp. */
export const V = { kcal: 0, protein: 1, carb: 2, fat: 3, satFat: 4, fiber: 5, sodium: 6, addedSugar: 7, meat: 8 } as const
export const V_SIZE = 9

export interface Candidate {
  recipe: Recipe
  /** Dinh dưỡng của 1 phần, sau khi giảm mặn, giảm đường. */
  perPortion: Float64Array
  /** Gram mua về cho 1 phần, không tính gia vị luôn có. */
  buy: { index: number; grams: number }[]
  portions: number[]
  /** Nguyên liệu cho nhiều đạm nhất, để không ăn mãi một thứ. */
  proteinSource: string
  /** Nguyên liệu chiếm phần lớn đĩa, để một bữa không có hai món từ cùng một thứ. */
  bulk: string[]
  /** Món chính không có thịt, cá, trứng, sữa. */
  plantOnly: boolean
}

export interface PoolContext {
  profile: Profile
  targets: Targets
  catalog: Catalog
}

/** Từ chừng này gram trong 1 phần thì coi là nguyên liệu chính của đĩa. */
const BULK_GRAMS = 40
/** Ít hơn chừng này chỉ là gia vị, như nước mắm. */
const ANIMAL_FOOD_GRAMS = 20

function portionsFor(role: Role): number[] {
  const { min, max } = PORTION[role]
  return Array.from({ length: Math.round((max - min) / PORTION_STEP) + 1 }, (_, i) => min + i * PORTION_STEP)
}

export function toCandidate(recipe: Recipe, { profile, catalog }: PoolContext, market: Market): Candidate {
  const dish = dishNutrition(recipe, 1, catalog, profile.conditions)
  const perPortion = new Float64Array(V_SIZE)
  for (const [key, i] of Object.entries(V)) perPortion[i] = dish[key as keyof typeof V]

  const buy: Candidate['buy'] = []
  let proteinSource = ''
  let mostProtein = 0
  for (const item of adjustedItems(recipe, catalog, profile.conditions)) {
    const ingredient = catalog.ingredients.get(item.id)
    if (!ingredient) continue
    const index = market.indexOf(item.id)
    if (index !== undefined) buy.push({ index, grams: grossGrams(ingredient, item.g) })
    const protein = item.g * (ingredient.nutrition?.protein ?? 0)
    if (protein > mostProtein) {
      mostProtein = protein
      proteinSource = item.id
    }
  }
  return {
    recipe, perPortion, buy, proteinSource,
    portions: portionsFor(recipe.role),
    bulk: recipe.items.filter((item) => item.g >= BULK_GRAMS).map((item) => item.id),
    plantOnly: !recipe.items.some((item) => item.g >= ANIMAL_FOOD_GRAMS && catalog.ingredients.get(item.id)?.animal),
  }
}

export type Pools = (role: Role, slot: MealSlot) => Candidate[]

/** Món app được phép tự chọn: hợp hồ sơ, đủ dữ liệu, chưa bị xoá. */
export function buildPools(ctx: PoolContext, market: Market): Pools {
  const allowed = [...ctx.catalog.recipes.values()].filter((recipe) => {
    if (recipe.deleted) return false
    const { ok, missing } = checkRecipe(recipe, ctx.profile, ctx.targets, ctx.catalog)
    return ok && missing.length === 0
  })
  const candidates = allowed.map((recipe) => toCandidate(recipe, ctx, market))
  const cache = new Map<string, Candidate[]>()
  return (role, slot) => {
    const key = `${role}:${slot}`
    let pool = cache.get(key)
    if (!pool) {
      pool = candidates.filter((c) => c.recipe.role === role && c.recipe.slots.includes(slot))
      cache.set(key, pool)
    }
    return pool
  }
}

/** Vì sao không còn món nào cho bữa này: nêu điều đang loại nhiều món nhất. */
export function explainEmptyPool(slot: MealSlot, { profile, targets, catalog }: PoolContext): string {
  const recipes = [...catalog.recipes.values()].filter((r) => !r.deleted && r.slots.includes(slot) && (r.role === 'du-bua' || r.role === 'man'))
  const open: Profile = { ...profile, vegan: false, avoidAllergens: [], avoidIngredients: [] }
  const noLimits: Targets = {
    ...targets, meatCap: null, carbCap: null, satFatMax: null,
    sodium: { ...targets.sodium, hard: false }, addedSugar: { ...targets.addedSugar, hard: false },
  }
  const blocked = (p: Profile, t: Targets) => recipes.filter((r) => !checkRecipe(r, p, t, catalog).ok).length

  const causes = [
    { label: 'có nguyên liệu động vật', count: profile.vegan ? blocked({ ...open, vegan: true }, noLimits) : 0 },
    ...profile.avoidAllergens.map((allergen) => ({
      label: `có ${ALLERGEN_LABEL[allergen]} bạn cần tránh`,
      count: blocked({ ...open, avoidAllergens: [allergen] }, noLimits),
    })),
    { label: 'có nguyên liệu bạn cần tránh', count: blocked({ ...open, avoidIngredients: profile.avoidIngredients }, noLimits) },
    { label: 'vượt giới hạn của bệnh', count: blocked(open, targets) },
  ].filter((cause) => cause.count > 0)

  const top = causes.sort((a, b) => b.count - a.count).slice(0, 2).map((cause) => `${cause.count} món ${cause.label}`)
  const why = top.length > 0 ? ` Trong ${recipes.length} món của bữa này: ${top.join(', ')}.` : ''
  return `Không còn món nào hợp với hồ sơ.${why} Bạn có thể tự thêm món, hoặc bớt nguyên liệu phải tránh.`
}
