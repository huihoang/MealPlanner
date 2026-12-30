import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { buildCatalog, isBuiltInRecipe } from '../data/catalog'
import { dateRange, toDateKey } from '../domain/dates'
import { emptyDay } from '../domain/day'
import { addToFridge, cookMeal, fridgeHolds, mealNeeds, reserve, takeFromFridge, uncookMeal } from '../domain/fridge'
import { generatePlan } from '../domain/planner'
import { buildShopping, type ShopLine } from '../domain/shopping'
import { autoPlanBlock, computeTargets } from '../domain/targets'
import { ALL_SLOTS, type Catalog, type DayPlan, type Ingredient, type MealSlot, type PlanItem, type Profile, type Recipe } from '../domain/types'
import { DATA_VERSION, initialData, type AppData } from './schema'
import { browserStorage } from './storage'

export const STORAGE_KEY = 'smart-meal-planner'
const PLAN_DAYS = 7
export const PORTION_RANGE = { min: 0.25, max: 5 }
const MANUAL_NAME_MAX = 200

interface Actions {
  saveProfile(profile: Profile): void
  skipWelcome(): void
  /** Thay các bữa chưa nấu từ `start` trở đi bằng thực đơn 7 ngày mới. Ngày đã qua thì bắt đầu từ hôm nay. */
  generateWeek(start: string, now?: Date): void
  /** Bỏ mọi bữa chưa nấu từ hôm nay trở đi. Trả về hàm hoàn tác. */
  clearUpcoming(today: string): () => void
  addItem(date: string, slot: MealSlot, item: PlanItem): void
  swapItem(date: string, slot: MealSlot, index: number, item: PlanItem): void
  setPortion(date: string, slot: MealSlot, index: number, portion: number): void
  removeItem(date: string, slot: MealSlot, index: number): void
  toggleCooked(date: string, slot: MealSlot): void
  setFridge(id: string, grams: number | null): void
  removeFridge(id: string): void
  toggleStaple(id: string): void
  /** `null` là dùng lại giá ước lượng của app. */
  setPrice(id: string, price: number | null): void
  /**
   * Bỏ dấu "đã mua" thì trừ lại tủ. Đã đem nấu một phần thì giữ nguyên dấu, vì trừ lúc đó sẽ làm sai lượng trong tủ.
   * Trả về `false` khi không đổi được.
   */
  toggleBought(id: string, status: ShopLine['status'], today: string): boolean
  addManual(name: string): void
  toggleManual(id: string): void
  removeManual(id: string): void
  clearBought(): void
  saveRecipe(recipe: Omit<Recipe, 'id'> & { id?: string }): string
  deleteRecipe(id: string): void
  restoreRecipe(id: string): void
  saveIngredient(ingredient: Omit<Ingredient, 'id' | 'custom'> & { id?: string }): string
  /** Ẩn khỏi danh sách và tủ lạnh. Món đang dùng nó vẫn tính bình thường. Trả về hàm hoàn tác. */
  deleteIngredient(id: string): () => void
  restoreIngredient(id: string): void
  replaceAll(data: AppData): void
}

export type AppState = AppData & Actions

const DATA_KEYS = Object.keys(initialData()) as (keyof AppData)[]

/** Phần dữ liệu của trạng thái, bỏ các hàm. */
export function dataOf(state: AppData): AppData {
  return Object.fromEntries(DATA_KEYS.map((key) => [key, state[key]])) as unknown as AppData
}

type CatalogSource = Pick<AppData, 'customIngredients' | 'customRecipes' | 'prices'>
let cached: { source: CatalogSource; catalog: Catalog } | null = null

/** Danh mục món và nguyên liệu, gồm cả phần người dùng tự thêm và giá đã sửa. */
export function catalogOf({ customIngredients, customRecipes, prices }: CatalogSource): Catalog {
  const same = cached && cached.source.customIngredients === customIngredients && cached.source.customRecipes === customRecipes && cached.source.prices === prices
  if (!same) cached = { source: { customIngredients, customRecipes, prices }, catalog: buildCatalog({ customIngredients, customRecipes, prices }) }
  return cached!.catalog
}

/** Không dùng `crypto.randomUUID`: hàm đó không có khi mở app qua http trong mạng nhà. */
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = record
  return rest
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}

/** Chỉ giữ lại các bữa đã nấu của một ngày. */
function cookedOnly(day: DayPlan): DayPlan {
  const kept = emptyDay()
  for (const slot of ALL_SLOTS) if (day[slot].cooked) kept[slot] = day[slot]
  return kept
}

export const useApp = create<AppState>()(
  persist<AppState, [], [], AppData>(
    (set, get) => {
      const editMeal = (date: string, slot: MealSlot, change: (items: PlanItem[]) => PlanItem[]) =>
        set((s) => {
          const day = s.plan[date] ?? emptyDay()
          if (day[slot].cooked) return s
          return { plan: { ...s.plan, [date]: { ...day, [slot]: { items: change(day[slot].items) } } } }
        })

      return {
        ...initialData(),

        saveProfile: (profile) => set({ profile, welcomed: true }),
        skipWelcome: () => set({ welcomed: true }),

        generateWeek: (chosen, now = new Date()) =>
          set((s) => {
            if (!s.profile || autoPlanBlock(s.profile, now)) return s
            const { profile } = s
            const catalog = catalogOf(s)
            const today = toDateKey(now)
            const start = chosen < today ? today : chosen
            const pending = Object.entries(s.plan)
              .filter(([date]) => date >= today && date < start)
              .flatMap(([, day]) => ALL_SLOTS.filter((slot) => !day[slot].cooked).map((slot) => mealNeeds(day[slot], catalog, profile.conditions)))
            const dates = dateRange(start, PLAN_DAYS)
            const seed = s.seed + 1
            const { plan } = generatePlan({
              profile, catalog, dates, seed,
              targets: computeTargets(profile, now),
              keep: s.plan,
              fridge: reserve(s.fridge, pending),
              staples: new Set(s.staples),
            })
            const others = Object.entries(s.plan).filter(([date]) => !dates.includes(date))
            const past = others.filter(([date]) => date < start)
            const cookedLater = others.filter(([date, day]) => date > start && ALL_SLOTS.some((slot) => day[slot].cooked))
            return {
              seed,
              // Đồ mua hôm trước đã nằm trong tủ. Dấu "còn đủ" thì phải kiểm lại, vì lượng cần đã khác.
              bought: Object.fromEntries(Object.entries(s.bought).filter(([, item]) => item.units > 0 && item.on === today)),
              plan: { ...Object.fromEntries(past), ...plan, ...Object.fromEntries(cookedLater.map(([date, day]) => [date, cookedOnly(day)])) },
            }
          }),

        clearUpcoming: (today) => {
          const { plan } = get()
          const kept = Object.entries(plan)
            .map(([date, day]): [string, DayPlan] => [date, date < today ? day : cookedOnly(day)])
            .filter(([date, day]) => date < today || ALL_SLOTS.some((slot) => day[slot].cooked))
          set({ plan: Object.fromEntries(kept) })
          return () => set({ plan })
        },

        addItem: (date, slot, item) => editMeal(date, slot, (items) => [...items, item]),
        swapItem: (date, slot, index, item) => editMeal(date, slot, (items) => items.map((old, i) => (i === index ? item : old))),
        setPortion: (date, slot, index, portion) =>
          editMeal(date, slot, (items) =>
            items.map((old, i) => (i === index ? { ...old, portion: Math.min(PORTION_RANGE.max, Math.max(PORTION_RANGE.min, portion)) } : old)),
          ),
        removeItem: (date, slot, index) => editMeal(date, slot, (items) => items.filter((_, i) => i !== index)),

        toggleCooked: (date, slot) =>
          set((s) => {
            const day = s.plan[date]
            const meal = day?.[slot]
            if (!day || !meal || meal.items.length === 0) return s
            if (meal.cooked) {
              return { fridge: uncookMeal(s.fridge, meal.cooked), plan: { ...s.plan, [date]: { ...day, [slot]: { items: meal.items } } } }
            }
            const cookedFor = s.profile?.conditions ?? []
            const { fridge, used } = cookMeal(s.fridge, mealNeeds(meal, catalogOf(s), cookedFor), new Set(s.staples))
            return { fridge, plan: { ...s.plan, [date]: { ...day, [slot]: { items: meal.items, cooked: used, cookedFor } } } }
          }),

        setFridge: (id, grams) => set((s) => ({ fridge: grams === 0 ? without(s.fridge, id) : { ...s.fridge, [id]: { grams } } })),
        removeFridge: (id) => set((s) => ({ fridge: without(s.fridge, id) })),
        toggleStaple: (id) => set((s) => ({ staples: s.staples.includes(id) ? s.staples.filter((x) => x !== id) : [...s.staples, id] })),
        setPrice: (id, price) => set((s) => ({ prices: price === null ? without(s.prices, id) : { ...s.prices, [id]: price } })),

        toggleBought: (id, status, today) => {
          const before = get().bought
          set((s) => {
            const existing = s.bought[id]
            if (status === 'da-mua') {
              return existing && fridgeHolds(s.fridge, id, existing.grams)
                ? { bought: without(s.bought, id), fridge: takeFromFridge(s.fridge, id, existing.grams) }
                : s
            }
            // Đọc lại danh sách hiện tại, để bấm nhanh hai lần không cộng hai lần.
            const list = buildShopping({
              plan: s.plan, today, fridge: s.fridge, catalog: catalogOf(s), staples: new Set(s.staples), conditions: s.profile?.conditions ?? [], bought: s.bought,
            })
            const line = list.groups.flatMap((g) => g.lines).find((l) => l.id === id && l.status === status)
            if (!line) return s
            if (status === 'kiem-lai') return { bought: { ...s.bought, [id]: { units: 0, grams: 0, cost: 0, on: today } } }
            return {
              fridge: addToFridge(s.fridge, id, line.grams),
              bought: {
                ...s.bought,
                [id]: { units: (existing?.units ?? 0) + line.units, grams: (existing?.grams ?? 0) + line.grams, cost: (existing?.cost ?? 0) + line.cost, on: today },
              },
            }
          })
          return get().bought !== before
        },

        addManual: (name) => {
          const trimmed = name.trim().slice(0, MANUAL_NAME_MAX)
          if (trimmed) set((s) => ({ manual: [...s.manual, { id: newId('muc'), name: trimmed, done: false }] }))
        },
        toggleManual: (id) => set((s) => ({ manual: s.manual.map((item) => (item.id === id ? { ...item, done: !item.done } : item)) })),
        removeManual: (id) => set((s) => ({ manual: s.manual.filter((item) => item.id !== id) })),
        clearBought: () => set((s) => ({ bought: {}, manual: s.manual.filter((item) => !item.done) })),

        saveRecipe: (recipe) => {
          const id = recipe.id ?? newId('mon')
          set((s) => ({ customRecipes: upsert(s.customRecipes, { ...recipe, id, custom: true }) }))
          return id
        },
        deleteRecipe: (id) => {
          if (!isBuiltInRecipe(id)) set((s) => ({ customRecipes: s.customRecipes.map((r) => (r.id === id ? { ...r, deleted: true } : r)) }))
        },
        restoreRecipe: (id) =>
          set((s) => ({
            customRecipes: isBuiltInRecipe(id)
              ? s.customRecipes.filter((r) => r.id !== id)
              : s.customRecipes.map((r) => (r.id === id ? { ...r, deleted: false } : r)),
          })),

        saveIngredient: (ingredient) => {
          const id = ingredient.id ?? newId('nl')
          // Giá trong form là giá mới nhất, nên bỏ giá đã sửa riêng trước đó.
          set((s) => ({ customIngredients: upsert(s.customIngredients, { ...ingredient, id, custom: true }), prices: without(s.prices, id) }))
          return id
        },
        deleteIngredient: (id) => {
          const { fridge, staples } = get()
          set((s) => ({
            customIngredients: s.customIngredients.map((i) => (i.id === id ? { ...i, deleted: true } : i)),
            fridge: without(s.fridge, id),
            staples: s.staples.filter((x) => x !== id),
          }))
          return () => {
            get().restoreIngredient(id)
            set((s) => ({
              fridge: fridge[id] ? { ...s.fridge, [id]: fridge[id] } : s.fridge,
              staples: staples.includes(id) ? [...s.staples, id] : s.staples,
            }))
          }
        },
        restoreIngredient: (id) => set((s) => ({ customIngredients: s.customIngredients.map((i) => (i.id === id ? { ...i, deleted: false } : i)) })),

        replaceAll: (data) => set(dataOf(data)),
      } satisfies AppState
    },
    { name: STORAGE_KEY, version: DATA_VERSION, storage: browserStorage, partialize: dataOf },
  ),
)

// Mở app ở hai tab: tab này đọc lại khi tab kia vừa lưu, để không ghi đè mất dữ liệu mới.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) void useApp.persist.rehydrate()
  })
}
