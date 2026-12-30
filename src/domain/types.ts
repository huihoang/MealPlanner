export type NutrientKey = 'kcal' | 'protein' | 'carb' | 'sugar' | 'fat' | 'satFat' | 'fiber' | 'sodium'
/** Gram, riêng kcal và natri (mg). `carb` là tinh bột đường đã trừ chất xơ. */
export type Nutrients = Record<NutrientKey, number>

export type Allergen =
  | 'tom-cua'
  | 'ngheu-so-muc'
  | 'ca'
  | 'dau-phong'
  | 'hat-cay'
  | 'trung'
  | 'sua'
  | 'dau-nanh'
  | 'lua-mi'
  | 'me'

export type Aisle = 'thit-ca' | 'rau-cu' | 'trung-sua' | 'do-kho' | 'gia-vi'
export type Purine = 'thap' | 'vua' | 'cao'

/** `grams` là lượng mua về, chưa bỏ vỏ, xương. */
export interface Unit {
  label: string
  grams: number
}

export interface Ingredient {
  id: string
  name: string
  aliases?: string[]
  aisle: Aisle
  /** Phần ăn được sau khi bỏ vỏ, xương, gốc (0–1). */
  edible: number
  /** Đơn vị bán nhỏ nhất và giá ước lượng (đồng). */
  sell: Unit & { price: number }
  /** Đơn vị quen dùng khi nấu và khi nhập tủ lạnh, ngoài gram. */
  unit?: Unit
  /** Trên 100g phần ăn được. `null` là chưa có dữ liệu. */
  nutrition: Nutrients | null
  animal: boolean | null
  allergens: Allergen[] | null
  purine: Purine | null
  /** Thịt, cá, gia cầm, hải sản: tính vào mức mỗi ngày của người gout. */
  meat?: boolean
  salty?: boolean
  addedSugar?: boolean
  /** Gia vị cơ bản, mặc định coi như luôn có. */
  staple?: boolean
  source: string
  custom?: boolean
  /** Nguyên liệu đã xoá vẫn giữ lại để món đang dùng nó đọc được. */
  deleted?: boolean
}

export type Role = 'man' | 'rau-canh' | 'tinh-bot' | 'du-bua' | 'phu'
export type MealSlot = 'sang' | 'trua' | 'toi' | 'phu'

export interface RecipeItem {
  id: string
  /** Gram phần ăn được cho 1 phần. */
  g: number
}

export interface Recipe {
  id: string
  name: string
  role: Role
  slots: MealSlot[]
  minutes: number
  /** Cách gọi 1 phần: "bát", "tô". Không ghi thì gọi là "phần". */
  serving?: string
  items: RecipeItem[]
  steps: string[]
  /** Ít gặp trong bữa hằng ngày: vẫn có trong danh sách, nhưng app ít tự chọn. */
  rare?: boolean
  custom?: boolean
  /** Món đã xoá vẫn giữ lại để thực đơn cũ đọc được. */
  deleted?: boolean
}

export type Condition = 'tieu-duong' | 'huyet-ap' | 'gout' | 'mo-mau'
export type Goal = 'giu-can' | 'giam-can' | 'tang-co'
export type Activity = 'it' | 'nhe' | 'vua' | 'nhieu'
export type Sex = 'nam' | 'nu'

export interface Profile {
  birthYear: number
  sex: Sex
  heightCm: number
  weightKg: number
  activity: Activity
  conditions: Condition[]
  goal: Goal
  vegan: boolean
  avoidAllergens: Allergen[]
  avoidIngredients: string[]
  /** Bệnh thận, mang thai, cho con bú hoặc đang theo chế độ ăn bác sĩ chỉ định. */
  specialCare: boolean
  /** Cho phép app tự thêm bữa phụ. */
  snacks: boolean
}

export interface PlanItem {
  recipeId: string
  portion: number
}

export interface Meal {
  items: PlanItem[]
  /** Có giá trị khi đã nấu: lượng (gram mua về) đã trừ khỏi tủ lạnh, để hoàn tác. */
  cooked?: Record<string, number>
  /** Bệnh đã khai lúc nấu, vì mức giảm mặn, giảm đường tính theo bệnh. */
  cookedFor?: Condition[]
  /** Vì sao app để trống bữa này. */
  emptyReason?: string
}

export type DayPlan = Record<MealSlot, Meal>
/** Khoá là ngày `YYYY-MM-DD` theo giờ địa phương. */
export type Plan = Record<string, DayPlan>

/** `grams: null` là có nhưng không rõ bao nhiêu. */
export type Fridge = Record<string, { grams: number | null }>

export interface Catalog {
  ingredients: Map<string, Ingredient>
  recipes: Map<string, Recipe>
}

export const MAIN_SLOTS = ['sang', 'trua', 'toi'] as const
export const ALL_SLOTS = ['sang', 'trua', 'toi', 'phu'] as const
