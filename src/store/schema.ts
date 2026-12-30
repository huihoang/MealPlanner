import { z } from 'zod'
import { INGREDIENTS } from '../data/ingredients'
import { addDays } from '../domain/dates'
import type { Bought, ManualItem } from '../domain/shopping'
import type { Fridge, Ingredient, Plan, Profile, Recipe } from '../domain/types'

export const DATA_VERSION = 1

/** Mọi dữ liệu của người dùng. Đây là thứ được lưu trên máy và ghi vào file sao lưu. */
export interface AppData {
  profile: Profile | null
  /** Đã qua màn hình chào, dù có nhập hồ sơ hay bỏ qua. */
  welcomed: boolean
  plan: Plan
  fridge: Fridge
  staples: string[]
  prices: Record<string, number>
  customIngredients: Ingredient[]
  customRecipes: Recipe[]
  bought: Record<string, Bought>
  manual: ManualItem[]
  seed: number
}

export function initialData(): AppData {
  return {
    profile: null, welcomed: false, plan: {}, fridge: {}, prices: {}, customIngredients: [], customRecipes: [], bought: {}, manual: [],
    staples: INGREDIENTS.filter((i) => i.staple).map((i) => i.id),
    seed: Math.floor(Math.random() * 1e9),
  }
}

/** Dài hơn thế này thì không phải chữ người dùng gõ. Form chặn ở mức thấp hơn nhiều. */
const text = z.string().max(5000)
const id = z.string().min(1).max(200)
/** Ngày có thật: "2026-13-45" thì không nhận. */
const dateKey = z.string().refine((key) => /^\d{4}-\d{2}-\d{2}$/.test(key) && addDays(key, 0) === key)
const amount = z.number().min(0)
const positive = z.number().positive()

const allergen = z.enum(['tom-cua', 'ngheu-so-muc', 'ca', 'dau-phong', 'hat-cay', 'trung', 'sua', 'dau-nanh', 'lua-mi', 'me'])
const condition = z.enum(['tieu-duong', 'huyet-ap', 'gout', 'mo-mau'])
const unit = { label: text, grams: positive }

const profile = z.object({
  birthYear: z.number().int().min(1900).max(2200),
  sex: z.enum(['nam', 'nu']),
  heightCm: z.number().min(50).max(260),
  weightKg: z.number().min(5).max(400),
  activity: z.enum(['it', 'nhe', 'vua', 'nhieu']),
  conditions: z.array(condition),
  goal: z.enum(['giu-can', 'giam-can', 'tang-co']),
  vegan: z.boolean(),
  avoidAllergens: z.array(allergen),
  avoidIngredients: z.array(id),
  specialCare: z.boolean(),
  snacks: z.boolean(),
})

const meal = z.object({
  items: z.array(z.object({ recipeId: id, portion: positive.max(20) })),
  cooked: z.record(id, amount).optional(),
  cookedFor: z.array(condition).optional(),
  emptyReason: text.optional(),
})

const nutrients = z.object({
  kcal: amount, protein: amount, carb: amount, sugar: amount, fat: amount, satFat: amount, fiber: amount, sodium: amount,
})

const ingredient = z.object({
  id,
  name: text.min(1),
  aliases: z.array(text).optional(),
  aisle: z.enum(['thit-ca', 'rau-cu', 'trung-sua', 'do-kho', 'gia-vi']),
  edible: positive.max(1),
  sell: z.object({ ...unit, price: amount }),
  unit: z.object(unit).optional(),
  nutrition: nutrients.nullable(),
  animal: z.boolean().nullable(),
  allergens: z.array(allergen).nullable(),
  purine: z.enum(['thap', 'vua', 'cao']).nullable(),
  meat: z.boolean().optional(),
  salty: z.boolean().optional(),
  addedSugar: z.boolean().optional(),
  staple: z.boolean().optional(),
  source: text,
  custom: z.boolean().optional(),
  deleted: z.boolean().optional(),
})

const slot = z.enum(['sang', 'trua', 'toi', 'phu'])
const recipe = z.object({
  id,
  name: text.min(1),
  role: z.enum(['man', 'rau-canh', 'tinh-bot', 'du-bua', 'phu']),
  slots: z.array(slot).min(1),
  minutes: amount,
  serving: text.optional(),
  items: z.array(z.object({ id, g: positive })),
  steps: z.array(text),
  rare: z.boolean().optional(),
  custom: z.boolean().optional(),
  deleted: z.boolean().optional(),
})

/** Trả phần đọc được. Phần hỏng thì báo tên qua `skip`, `undefined` nghĩa là không đọc được gì. */
type Reader<T> = (value: unknown, skip: (what: string, count?: number) => void) => T | undefined

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Một khối không tách ra được, hỏng là bỏ cả khối. */
function whole<T>(schema: z.ZodType<T>, name?: string): Reader<T> {
  return (value, skip) => {
    const result = schema.safeParse(value)
    if (result.success) return result.data
    if (name) skip(name)
    return undefined
  }
}

/** Danh sách: chỉ bỏ những mục hỏng. */
function list<T>(schema: z.ZodType<T>, name: string): Reader<T[]> {
  return (value, skip) => {
    if (!Array.isArray(value)) return void skip(name)
    const good = value.map((item) => schema.safeParse(item)).filter((result) => result.success)
    if (good.length < value.length) skip(name, value.length - good.length)
    return good.map((result) => result.data)
  }
}

/** Bảng tra: chỉ bỏ những dòng hỏng. */
function record<T>(key: z.ZodType<string>, schema: z.ZodType<T>, name: string, each = name): Reader<Record<string, T>> {
  return (value, skip) => {
    if (!isRecord(value)) return void skip(name)
    const rows = Object.entries(value)
    const good = rows.flatMap(([k, item]): [string, T][] => {
      const result = schema.safeParse(item)
      return key.safeParse(k).success && result.success ? [[k, result.data]] : []
    })
    if (good.length < rows.length) skip(each, rows.length - good.length)
    return Object.fromEntries(good)
  }
}

const READERS: { [K in keyof AppData]: Reader<AppData[K]> } = {
  profile: whole<Profile | null>(profile.nullable(), 'hồ sơ'),
  welcomed: whole(z.boolean()),
  plan: record(dateKey, z.object({ sang: meal, trua: meal, toi: meal, phu: meal }), 'thực đơn', 'ngày thực đơn'),
  fridge: record(id, z.object({ grams: amount.nullable() }), 'tủ lạnh', 'thứ trong tủ lạnh'),
  staples: list(id, 'gia vị luôn có'),
  prices: record(id, amount, 'giá đã sửa'),
  customIngredients: list<Ingredient>(ingredient, 'nguyên liệu của bạn'),
  customRecipes: list<Recipe>(recipe, 'món của bạn'),
  bought: record(id, z.object({ units: amount, grams: amount, cost: amount, on: dateKey.optional() }), 'mục đã mua'),
  manual: list(z.object({ id, name: text, done: z.boolean() }), 'mục mua thêm'),
  seed: whole(z.number().int().min(0)),
}

export interface ParsedData {
  data: AppData
  /** Những phần hỏng đã bỏ qua, ví dụ "hồ sơ, 2 món của bạn". Rỗng là đọc được hết. */
  skipped: string
}

/** Đọc dữ liệu đã lưu hoặc trong file. Một mục hỏng chỉ mất đúng mục đó. `null` khi không đọc được gì. */
export function parseData(value: unknown): ParsedData | null {
  if (!isRecord(value)) return null
  const skipped = new Map<string, number>()
  const found: Partial<AppData> = {}
  for (const key of Object.keys(READERS) as (keyof AppData)[]) {
    const part = READERS[key](value[key], (what, count = 0) => skipped.set(what, count))
    if (part !== undefined) Object.assign(found, { [key]: part })
  }
  if (Object.keys(found).length === 0) return null
  const data = { ...initialData(), ...found }
  return {
    // Đã có hồ sơ thì chắc chắn đã qua màn hình chào.
    data: { ...data, welcomed: data.welcomed || data.profile !== null },
    skipped: [...skipped].map(([what, count]) => (count > 0 ? `${count} ${what}` : what)).join(', '),
  }
}
