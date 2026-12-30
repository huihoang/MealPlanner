import { num } from './format'
import { dishNutrition, UNKNOWN_INGREDIENT } from './nutrition'
import { DISH_SHARE_OF_DAY } from './rules'
import type { Targets } from './targets'
import type { Allergen, Catalog, Ingredient, Profile, Recipe } from './types'

export const ALLERGEN_LABEL: Record<Allergen, string> = {
  'tom-cua': 'tôm cua', 'ngheu-so-muc': 'nghêu sò mực', ca: 'cá', 'dau-phong': 'đậu phộng', 'hat-cay': 'hạt cây',
  trung: 'trứng', sua: 'sữa', 'dau-nanh': 'đậu nành', 'lua-mi': 'lúa mì', me: 'mè',
}

export interface Suitability {
  /** `false` khi phạm điều phải tránh hoặc quá mốc của một món. */
  ok: boolean
  reasons: string[]
  /** Nguyên liệu thiếu dữ liệu. App không tự chọn món này vì không xét được. */
  missing: string[]
  /** Trong số đó, thứ thiếu đúng dữ liệu cần để xét cho người này: người dị ứng thì cần biết nhóm dị ứng. */
  unsure: string[]
  /** Có lý do dựa trên mốc 40% của ngày, là quy ước của app chứ không phải ngưỡng y khoa. */
  byShare: boolean
}

const lower = (name: string) => name.charAt(0).toLowerCase() + name.slice(1)
const names = (list: Ingredient[]) => list.map((i) => lower(i.name)).join(', ')

/** Biết chắc là hợp, không tính món chưa xét được. */
export const isSuitable = (fit: Suitability) => fit.ok && fit.unsure.length === 0

function leavesDoubt(ingredient: Ingredient, profile: Profile): boolean {
  return (
    (profile.vegan && ingredient.animal === null) ||
    (profile.avoidAllergens.length > 0 && ingredient.allergens === null) ||
    (profile.conditions.includes('gout') && ingredient.purine === null) ||
    (profile.conditions.length > 0 && ingredient.nutrition === null)
  )
}

const ratio = (value: number, dayLimit: number | null) => (dayLimit === null ? null : value / dayLimit)

/** Thiếu bất cứ dữ liệu nào cần để xét an toàn. */
function isIncomplete(ingredient: Ingredient): boolean {
  return ingredient.nutrition === null || ingredient.animal === null || ingredient.allergens === null || ingredient.purine === null
}

export function checkRecipe(recipe: Recipe, profile: Profile | null, targets: Targets | null, catalog: Catalog): Suitability {
  const ingredients: Ingredient[] = []
  const missing: string[] = []
  for (const { id } of recipe.items) {
    const ingredient = catalog.ingredients.get(id)
    if (ingredient) ingredients.push(ingredient)
    if (!ingredient || isIncomplete(ingredient)) missing.push(ingredient?.name ?? UNKNOWN_INGREDIENT)
  }
  if (!profile || !targets) return { ok: true, reasons: [], missing, unsure: [], byShare: false }

  const reasons: string[] = []

  if (profile.vegan) {
    const animal = ingredients.filter((i) => i.animal)
    if (animal.length > 0) reasons.push(`Không thuần chay: có ${names(animal)}`)
  }
  for (const allergen of profile.avoidAllergens) {
    const found = ingredients.filter((i) => i.allergens?.includes(allergen))
    if (found.length > 0) reasons.push(`Có ${names(found)}, thuộc nhóm ${ALLERGEN_LABEL[allergen]} bạn cần tránh`)
  }
  const avoided = ingredients.filter((i) => profile.avoidIngredients.includes(i.id))
  if (avoided.length > 0) reasons.push(`Có ${names(avoided)} mà bạn cần tránh`)

  if (targets.meatCap !== null) {
    const rich = ingredients.filter((i) => i.purine === 'cao')
    if (rich.length > 0) reasons.push(`Nhiều purin (${names(rich)}), không hợp người gout`)
  }

  const dish = dishNutrition(recipe, 1, catalog, profile.conditions)
  const shares: [string, string, number | null][] = [
    ['Nhiều thịt cá', `${num(dish.meat, 0)} g`, ratio(dish.meat, targets.meatCap)],
    ['Nhiều muối', `${num(dish.sodium, 0)} mg natri`, ratio(dish.sodium, targets.sodium.hard ? targets.sodium.max : null)],
    ['Nhiều tinh bột đường', `${num(dish.carb, 0)} g`, ratio(dish.carb, targets.carbCap?.day ?? null)],
    ['Nhiều đường', `${num(dish.addedSugar, 0)} g`, ratio(dish.addedSugar, targets.addedSugar.hard ? targets.addedSugar.max : null)],
    ['Nhiều béo bão hoà', `${num(dish.satFat)} g`, ratio(dish.satFat, targets.satFatMax)],
  ]
  const heavy = shares.filter(([, , share]) => share !== null && share > DISH_SHARE_OF_DAY + 1e-9)
  for (const [what, amount] of heavy) reasons.push(`${what}: ${amount} một phần, quá ${Math.round(DISH_SHARE_OF_DAY * 100)}% mức cả ngày của bạn`)

  const unsure = recipe.items.flatMap(({ id }) => {
    const ingredient = catalog.ingredients.get(id)
    return !ingredient || leavesDoubt(ingredient, profile) ? [ingredient?.name ?? UNKNOWN_INGREDIENT] : []
  })
  return { ok: reasons.length === 0, reasons, missing, unsure, byShare: heavy.length > 0 }
}
