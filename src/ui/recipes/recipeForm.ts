import { num, parseNumber } from '../../domain/format'
import type { Ingredient, MealSlot, Recipe, Role } from '../../domain/types'
import { unitOptions } from '../../domain/units'

export interface RecipeFormItem {
  id: string
  count: string
  /** Nhãn đơn vị: "g" là gram phần ăn được, còn lại là đơn vị mua về như "quả". */
  unit: string
}

export interface RecipeForm {
  name: string
  role: Role
  slots: MealSlot[]
  minutes: string
  serving: string
  items: RecipeFormItem[]
  /** Mỗi dòng là một bước. */
  steps: string
  rare?: boolean
}

export type RecipeErrors = Partial<Record<'name' | 'slots' | 'minutes' | 'serving' | 'items' | 'steps', string>>

const MAX = { name: 100, serving: 30, step: 2000, minutes: 10_000, grams: 5000 }

export function emptyRecipeForm(): RecipeForm {
  return { name: '', role: 'man', slots: ['trua', 'toi'], minutes: '', serving: '', items: [], steps: '' }
}

const asText = (value: number) => num(value, 2).replaceAll('.', '')

export function recipeToForm(recipe: Recipe): RecipeForm {
  return {
    name: recipe.name, role: recipe.role, slots: recipe.slots, minutes: asText(recipe.minutes), serving: recipe.serving ?? '',
    items: recipe.items.map(({ id, g }) => ({ id, count: asText(g), unit: 'g' })),
    steps: recipe.steps.join('\n'),
    ...(recipe.rare && { rare: true }),
  }
}

/** Gram phần ăn được của một dòng, hoặc `null` nếu chưa nhập đúng hay ít đến mức làm tròn về 0. */
function edibleGrams({ count, unit }: RecipeFormItem, ingredient: Ingredient | undefined): number | null {
  const amount = parseNumber(count)
  if (!amount) return null
  if (unit === 'g' || !ingredient) return amount
  const chosen = unitOptions(ingredient).find((option) => option.label === unit)
  return (chosen && Math.round(amount * chosen.grams * ingredient.edible * 10) / 10) || null
}

export function readRecipeForm(form: RecipeForm, find: (id: string) => Ingredient | undefined): { recipe: Omit<Recipe, 'id'> } | { errors: RecipeErrors } {
  const errors: RecipeErrors = {}
  const name = form.name.trim()
  if (!name) errors.name = 'Đặt tên cho món.'
  else if (name.length > MAX.name) errors.name = `Tên dài quá, giữ trong ${MAX.name} ký tự.`
  if (form.slots.length === 0) errors.slots = 'Chọn ít nhất một bữa.'
  const minutes = parseNumber(form.minutes)
  if (minutes === null || minutes > MAX.minutes) errors.minutes = 'Nhập số phút, ví dụ 20.'
  const serving = form.serving.trim()
  if (serving.length > MAX.serving) errors.serving = `Giữ trong ${MAX.serving} ký tự.`

  const items = form.items.map((item) => ({ id: item.id, g: edibleGrams(item, find(item.id)) }))
  const unread = items.find((item) => item.g === null)
  const heavy = items.find((item) => item.g !== null && item.g > MAX.grams)
  if (items.length === 0) errors.items = 'Thêm ít nhất một nguyên liệu.'
  else if (unread) errors.items = `Nhập lượng cho ${find(unread.id)?.name ?? 'nguyên liệu này'}, lớn hơn 0.`
  else if (heavy) errors.items = `Lượng ${find(heavy.id)?.name ?? 'nguyên liệu này'} cho một phần quá lớn, tối đa ${MAX.grams / 1000} kg.`

  const steps = form.steps.split('\n').map((line) => line.trim()).filter(Boolean)
  const longStep = steps.findIndex((step) => step.length > MAX.step)
  if (steps.length === 0) errors.steps = 'Viết ít nhất một bước, mỗi bước một dòng.'
  else if (longStep >= 0) errors.steps = `Bước ${longStep + 1} dài quá, hãy tách thành nhiều dòng.`

  if (Object.keys(errors).length > 0) return { errors }
  return {
    recipe: {
      name, role: form.role, slots: form.slots, minutes: minutes!, steps,
      items: items.map(({ id, g }) => ({ id, g: g! })),
      ...(serving && { serving }),
      ...(form.rare && { rare: true }),
    },
  }
}
