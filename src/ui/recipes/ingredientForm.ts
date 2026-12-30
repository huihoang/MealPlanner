import { num, parseNumber } from '../../domain/format'
import { NUTRIENT_KEYS } from '../../domain/nutrition'
import type { Aisle, Allergen, Ingredient, NutrientKey, Nutrients, Purine } from '../../domain/types'

export interface IngredientForm {
  name: string
  aisle: Aisle
  sellLabel: string
  sellGrams: string
  price: string
  nutrition: Record<NutrientKey, string>
  animal: 'co' | 'khong' | ''
  allergenMode: 'co' | 'khong' | ''
  allergens: Allergen[]
  purine: Purine | ''
}

export type IngredientErrors = Partial<Record<'name' | 'sell' | 'price' | 'nutrition' | 'allergens', string>>
export type NewIngredient = Omit<Ingredient, 'id' | 'custom'>

const OWN_SOURCE = 'Bạn tự thêm'
/** Gia vị từ mức này trên 100g thì tính là gia vị mặn hoặc đường thêm vào, để app giảm theo bệnh. */
const SALTY_SODIUM = 1500
const SWEET_SUGAR = 40

const MAX = { name: 100, sellLabel: 30, sellGrams: 100_000, price: 100_000_000 }
/** Nhiều nhất có thể có trong 100g: dầu ăn khoảng 900 kcal, muối khoảng 39.000 mg natri. Quá mức này là gõ nhầm. */
const MAX_PER_100G: Partial<Record<NutrientKey, number>> = { kcal: 900, sodium: 40_000 }
const MAX_GRAMS_PER_100G = 100

const eachNutrient = <T>(value: (key: NutrientKey) => T) => Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, value(key)])) as Record<NutrientKey, T>
const asText = (value: number) => num(value, 2).replaceAll('.', '')

export function emptyIngredientForm(name: string): IngredientForm {
  return {
    name, aisle: 'rau-cu', sellLabel: '100g', sellGrams: '100', price: '', nutrition: eachNutrient(() => ''),
    animal: '', allergenMode: '', allergens: [], purine: '',
  }
}

export function ingredientToForm(ingredient: Ingredient): IngredientForm {
  const { name, aisle, sell, nutrition, animal, allergens, purine } = ingredient
  return {
    name, aisle, sellLabel: sell.label, sellGrams: asText(sell.grams), price: asText(sell.price),
    nutrition: eachNutrient((key) => (nutrition ? asText(nutrition[key]) : '')),
    animal: animal === null ? '' : animal ? 'co' : 'khong',
    allergenMode: allergens === null ? '' : allergens.length > 0 ? 'co' : 'khong',
    allergens: allergens ?? [],
    purine: purine ?? '',
  }
}

function readNutrition(form: IngredientForm): { values: Nutrients | null } | { error: string } {
  if (NUTRIENT_KEYS.every((key) => form.nutrition[key].trim() === '')) return { values: null }
  const values = eachNutrient((key) => parseNumber(form.nutrition[key]))
  if (NUTRIENT_KEYS.some((key) => values[key] === null)) return { error: 'Điền đủ 8 số, hoặc để trống hết.' }
  const impossible = NUTRIENT_KEYS.some((key) => values[key]! > (MAX_PER_100G[key] ?? MAX_GRAMS_PER_100G))
  return impossible ? { error: 'Có số lớn hơn mức có thể có trong 100g. Kiểm lại xem nhãn ghi cho 100g hay cho cả gói.' } : { values: values as Nutrients }
}

export function readIngredientForm(form: IngredientForm): { ingredient: NewIngredient } | { errors: IngredientErrors } {
  const errors: IngredientErrors = {}
  const name = form.name.trim()
  const label = form.sellLabel.trim()
  const sellGrams = parseNumber(form.sellGrams)
  const price = form.price.trim() === '' ? 0 : parseNumber(form.price)
  const nutrition = readNutrition(form)
  if (!name) errors.name = 'Nhập tên nguyên liệu.'
  else if (name.length > MAX.name) errors.name = `Tên dài quá, giữ trong ${MAX.name} ký tự.`
  if (!label || !sellGrams) errors.sell = 'Nhập đơn vị bán và số gram của nó, ví dụ bó, 300.'
  else if (label.length > MAX.sellLabel) errors.sell = `Đơn vị bán dài quá, giữ trong ${MAX.sellLabel} ký tự.`
  else if (sellGrams > MAX.sellGrams) errors.sell = `Mỗi đơn vị bán nặng tối đa ${MAX.sellGrams / 1000} kg.`
  if (price === null || price > MAX.price) errors.price = 'Nhập giá bằng số, ví dụ 12.000.'
  if ('error' in nutrition) errors.nutrition = nutrition.error
  if (form.allergenMode === 'co' && form.allergens.length === 0) errors.allergens = 'Chọn ít nhất một nhóm.'
  if (Object.keys(errors).length > 0 || 'error' in nutrition) return { errors }

  const { values } = nutrition
  const animal = form.animal === '' ? null : form.animal === 'co'
  const seasoning = form.aisle === 'gia-vi' && values !== null
  return {
    ingredient: {
      name, aisle: form.aisle, edible: 1, sell: { label, grams: sellGrams!, price: price! },
      nutrition: values, animal,
      allergens: form.allergenMode === '' ? null : form.allergenMode === 'co' ? form.allergens : [],
      purine: form.purine || null,
      source: OWN_SOURCE,
      ...(form.aisle === 'thit-ca' && animal !== false && { meat: true }),
      ...(seasoning && values.sodium >= SALTY_SODIUM && { salty: true }),
      ...(seasoning && values.sugar >= SWEET_SUGAR && { addedSugar: true }),
    },
  }
}
