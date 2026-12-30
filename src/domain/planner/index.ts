import { emptyDay, mealNutrition } from '../day'
import { makeRng } from '../rng'
import type { Targets } from '../targets'
import { ALL_SLOTS, MAIN_SLOTS, type Catalog, type DayPlan, type Fridge, type MealSlot, type Plan, type PlanItem, type Profile } from '../types'
import { Market } from './market'
import { buildPools, explainEmptyPool, toCandidate, V, V_SIZE, type Candidate, type Pools } from './pool'
import { toLimits, type Limits } from './score'
import { DayState, searchDay, SNACK_MEAL, type DayProblem, type OpenMeal } from './search'

export interface PlannerContext {
  profile: Profile
  targets: Targets
  catalog: Catalog
  fridge: Fridge
  /** Gia vị coi như luôn có. */
  staples: ReadonlySet<string>
}

export interface PlannerInput extends PlannerContext {
  dates: string[]
  /** Thực đơn đang có: bữa đã nấu được giữ nguyên, ngày trước đó dùng để tránh lặp món. */
  keep: Plan
  seed: number
}

export interface Blank {
  date: string
  slot: MealSlot
  reason: string
}

const DISH_REPEAT = { nextDay: 60, thirdTime: 60, again: 10 }
const SIDE_REPEAT = { nextDay: 10, thirdTime: 10, again: 3 }
const PROTEIN_NEXT_DAY = 3
const RARE_DISH = 8
/** Người không ăn chay thì món chính nên thường có thịt, cá hoặc trứng, nhất là khi tập tăng cơ. */
const PLANT_MAIN = 14
const PLANT_MAIN_GYM = 38
/** Thưởng khi món dùng hết một thứ đang có trong tủ, ít hơn nếu chỉ dùng được một phần. */
const USE_FRIDGE = 12
/** Độ ngẫu nhiên, để mỗi lần tạo ra một thực đơn khác. */
const TASTE = 8
const ONE_DISH_CHANCE = 0.25

/** Món đã ăn theo số thứ tự ngày, để không lặp quá dày. */
class History {
  private readonly days = new Map<string, number[]>()
  private readonly proteins = new Map<string, Set<number>>()

  add(day: number, recipeId: string, proteinSource: string): void {
    this.days.set(recipeId, [...(this.days.get(recipeId) ?? []), day])
    this.proteins.set(proteinSource, (this.proteins.get(proteinSource) ?? new Set()).add(day))
  }

  penalty(day: number, { recipe, proteinSource }: Candidate): number {
    if (recipe.role === 'tinh-bot') return 0
    const nearby = (this.days.get(recipe.id) ?? []).filter((d) => Math.abs(d - day) < 7)
    const main = recipe.role === 'man' || recipe.role === 'du-bua'
    const weight = main ? DISH_REPEAT : SIDE_REPEAT
    let penalty = 0
    if (nearby.some((d) => Math.abs(d - day) === 1)) penalty += weight.nextDay
    if (nearby.length >= 2) penalty += weight.thirdTime
    else if (nearby.length === 1) penalty += weight.again
    const eaten = this.proteins.get(proteinSource)
    if (main && (eaten?.has(day - 1) || eaten?.has(day + 1))) penalty += PROTEIN_NEXT_DAY
    return penalty
  }
}

/** Mức quen thuộc trong bữa ăn hằng ngày, không liên quan dinh dưỡng. */
function habitPenalty({ recipe, plantOnly }: Candidate, profile: Profile): number {
  const lunchOrDinnerMain = recipe.role === 'man' || (recipe.role === 'du-bua' && recipe.slots.includes('trua'))
  const plantPenalty = profile.vegan ? 0 : profile.goal === 'tang-co' ? PLANT_MAIN_GYM : PLANT_MAIN
  return (recipe.rare ? RARE_DISH : 0) + (plantOnly && lunchOrDinnerMain ? plantPenalty : 0)
}

/** Món này dùng được bao nhiêu phần của những thứ còn trong tủ. */
function fridgeBonus({ buy }: Candidate, stock: Float64Array, inFridge: Float64Array): number {
  let share = 0
  for (const { index, grams } of buy) {
    const left = stock[index]!
    if (inFridge[index]! > 0 && left > 0) share += Math.min(1, grams / left)
  }
  return USE_FRIDGE * share
}

/** Số ngày giữa hai khoá ngày. */
function dayNumber(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000)
}

function fixedPart(day: DayPlan, ctx: PlannerContext): DayProblem['fixed'] {
  const total = new Float64Array(V_SIZE)
  const mealKcal = new Float64Array(4)
  const mealCarb = new Float64Array(4)
  ALL_SLOTS.forEach((slot, meal) => {
    const dish = mealNutrition(day[slot], ctx)
    for (const [key, i] of Object.entries(V)) total[i]! += dish[key as keyof typeof V]
    mealKcal[meal] = dish.kcal
    mealCarb[meal] = dish.carb
  })
  return { total, mealKcal, mealCarb }
}

function openMeal(slot: MealSlot, pools: Pools): OpenMeal | null {
  // Bữa sáng không còn món riêng thì ăn cơm như bữa trưa.
  const setSlot = slot === 'sang' && pools('man', 'sang').length === 0 ? 'trua' : slot
  const oneDish = pools('du-bua', slot)
  const mains = pools('man', setSlot)
  if (oneDish.length === 0 && mains.length === 0) return null
  const set = mains.length > 0 ? [mains, pools('rau-canh', setSlot), pools('tinh-bot', setSlot)].filter((pool) => pool.length > 0) : []
  return { meal: ALL_SLOTS.indexOf(slot), oneDish, set, oneDishChance: slot === 'sang' ? 1 : ONE_DISH_CHANCE }
}

/** Cách bỏ bớt bữa khi không thể xếp đủ: thử bỏ ít bữa nhất trước. */
function subsets<T>(list: T[], size: number): T[][] {
  if (size === 0) return [[]]
  return list.flatMap((item, i) => subsets(list.slice(i + 1), size - 1).map((rest) => [item, ...rest]))
}

const LIMIT_NAMES: [keyof typeof V, (l: Limits) => number, string][] = [
  ['sodium', (l) => (l.sodiumHard ? l.sodiumMax : Infinity), 'muối'],
  ['carb', (l) => l.carbDay, 'tinh bột đường'],
  ['addedSugar', (l) => (l.sugarHard ? l.sugarMax : Infinity), 'đường'],
  ['satFat', (l) => l.satFat, 'béo bão hoà'],
  ['meat', (l) => l.meat, 'thịt cá'],
]

function explainLimits(problem: DayProblem): string {
  const { limits, fixed } = problem
  const used = LIMIT_NAMES.filter(([key, max]) => fixed.total[V[key]]! > max(limits) * 0.8).map(([, , name]) => name)
  if (used.length > 0) return `Các bữa đã nấu trong ngày gần hết mức ${used.join(', ')} của cả ngày, nên app không xếp thêm món vào bữa này.`
  return 'Không có cách xếp nào giữ được cả ngày trong giới hạn của bệnh. Bạn có thể tự thêm món nhạt hơn, ít béo hoặc ít tinh bột hơn.'
}

export function generatePlan(input: PlannerInput): { plan: Plan; blanks: Blank[] } {
  const { catalog, dates, keep, profile, targets } = input
  const rng = makeRng(input.seed)
  const market = new Market(catalog, input.staples)
  const pools = buildPools(input, market)
  const limits = toLimits(targets)
  const inFridge = market.stockOf(input.fridge)
  const stock = inFridge.slice()
  const history = new History()
  const plan: Plan = {}
  const blanks: Blank[] = []

  const remember = (date: string, items: PlanItem[]) => {
    for (const { recipeId } of items) {
      const recipe = catalog.recipes.get(recipeId)
      if (recipe) history.add(dayNumber(date), recipeId, toCandidate(recipe, input, market).proteinSource)
    }
  }
  for (const [date, day] of Object.entries(keep)) {
    for (const slot of ALL_SLOTS) if (!dates.includes(date) || day[slot].cooked) remember(date, day[slot].items)
  }

  for (const date of dates) {
    const day = emptyDay()
    for (const slot of ALL_SLOTS) if (keep[date]?.[slot].cooked) day[slot] = keep[date]![slot]
    plan[date] = day

    const blank = (slot: MealSlot, reason: string) => {
      day[slot].emptyReason = reason
      blanks.push({ date, slot, reason })
    }
    const open: { slot: MealSlot; meal: OpenMeal }[] = []
    for (const slot of MAIN_SLOTS) {
      if (day[slot].cooked) continue
      const meal = openMeal(slot, pools)
      if (meal) open.push({ slot, meal })
      else blank(slot, explainEmptyPool(slot, input))
    }
    if (open.length === 0) continue

    const penalties = new Map<Candidate, number>()
    const penaltyOf = (candidate: Candidate) => {
      let penalty = penalties.get(candidate)
      if (penalty === undefined) {
        penalty = history.penalty(dayNumber(date), candidate) + habitPenalty(candidate, profile) - fridgeBonus(candidate, stock, inFridge) + rng() * TASTE
        penalties.set(candidate, penalty)
      }
      return penalty
    }
    const problem: DayProblem = {
      open: [], limits, market, stock, penaltyOf,
      snacks: profile.snacks && !day.phu.cooked ? pools('phu', 'phu') : [],
      fixed: fixedPart(day, input),
      balanced: MAIN_SLOTS.every((slot) => day[slot].cooked || open.some((o) => o.slot === slot)),
    }

    let result: ReturnType<typeof searchDay> = null
    let used = open
    for (let size = open.length; size > 0 && !result; size--) {
      for (const choice of subsets(open, size)) {
        const attempt = searchDay({ ...problem, open: choice.map((o) => o.meal), balanced: problem.balanced && size === open.length }, rng)
        if (attempt && (!result || attempt.score < result.score)) {
          result = attempt
          used = choice
        }
      }
    }
    if (!result) used = []
    for (const { slot } of open) if (!used.some((o) => o.slot === slot)) blank(slot, explainLimits(problem))
    if (!result) continue

    for (const { meal, candidate, portion } of result.picks) day[ALL_SLOTS[meal]!].items.push({ recipeId: candidate.recipe.id, portion })
    market.consume(stock, result.needs)
    for (const slot of ALL_SLOTS) if (!day[slot].cooked) remember(date, day[slot].items)
  }
  return { plan, blanks }
}

export interface SwapInput extends PlannerContext {
  plan: Plan
  date: string
  slot: MealSlot
  index: number
}

const MAX_SWAPS = 3

/** Món thay thế cùng vai trò, vẫn giữ cả ngày trong giới hạn cứng, xếp từ hợp nhất. */
export function swapOptions(input: SwapInput): PlanItem[] {
  const { catalog, plan, date, slot, index } = input
  const current = plan[date]?.[slot].items[index]
  const currentRecipe = current && catalog.recipes.get(current.recipeId)
  if (!currentRecipe) return []

  const market = new Market(catalog, input.staples)
  const pools = buildPools(input, market)
  const inSlot = pools(currentRecipe.role, slot)
  const pool = inSlot.length > 0 ? inSlot : pools(currentRecipe.role, 'trua')

  const history = new History()
  const inFridge = market.stockOf(input.fridge)
  const stock = inFridge.slice()
  const need = new Float64Array(market.size)
  const rest = structuredClone(plan[date]!)
  rest[slot].items.splice(index, 1)
  for (const [otherDate, day] of Object.entries({ ...plan, [date]: rest })) {
    for (const s of ALL_SLOTS) {
      for (const { recipeId, portion } of day[s].items) {
        const recipe = catalog.recipes.get(recipeId)
        if (!recipe) continue
        const candidate = toCandidate(recipe, input, market)
        if (otherDate !== date) history.add(dayNumber(otherDate), recipeId, candidate.proteinSource)
        if (!day[s].cooked && otherDate >= date) for (const b of candidate.buy) need[b.index]! += b.grams * portion
      }
    }
  }
  market.consume(stock, need)

  const today = new Set(ALL_SLOTS.flatMap((s) => plan[date]![s].items.map((i) => i.recipeId)))
  const state = new DayState({
    open: [], snacks: [], limits: toLimits(input.targets), market, stock,
    penaltyOf: (candidate) => history.penalty(dayNumber(date), candidate) + habitPenalty(candidate, input.profile) - fridgeBonus(candidate, stock, inFridge),
    fixed: fixedPart(rest, input),
    balanced: MAIN_SLOTS.every((s) => plan[date]![s].items.length > 0),
  })
  const meal = slot === 'phu' ? SNACK_MEAL : ALL_SLOTS.indexOf(slot)
  return pool
    .filter((candidate) => !today.has(candidate.recipe.id))
    .map((candidate) => state.best(meal, [candidate])!)
    .filter(({ candidate, portion }) => state.isSafeWith(meal, candidate, portion))
    .sort((a, b) => a.score - b.score)
    .slice(0, MAX_SWAPS)
    .map(({ candidate, portion }) => ({ recipeId: candidate.recipe.id, portion }))
}
