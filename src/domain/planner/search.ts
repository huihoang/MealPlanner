import { MAX_SNACKS, PORTION } from '../rules'
import type { Role } from '../types'
import type { Market } from './market'
import { V, V_SIZE, type Candidate } from './pool'
import { hardPenalty, scoreNutrition, type Limits } from './score'

/** Điểm phạt, cùng thang với điểm dinh dưỡng trong score.ts. */
const COST = 0.2 / 1000 // mỗi 1.000đ phải mua thêm
const SAME_DISH_SAME_DAY = 100
const SAME_PROTEIN_SAME_DAY = 8
const SAME_BULK_SAME_MEAL = 8
const EXTRA_SNACK = 4

/** Càng nhiều thì thực đơn càng tốt nhưng càng lâu. */
const RESTARTS = 6
const SAMPLE = 14
const MAX_SWEEPS = 5

export const SNACK_MEAL = 3

/** Một bữa cần xếp: một món đủ bữa, hoặc món mặn + rau canh + tinh bột. */
export interface OpenMeal {
  meal: number
  oneDish: Candidate[]
  /** Món mặn, rau canh, tinh bột. Rỗng khi không có món mặn nào hợp. */
  set: Candidate[][]
  /** Xác suất thử món đủ bữa. */
  oneDishChance: number
}

export interface DayProblem {
  open: OpenMeal[]
  snacks: Candidate[]
  /** Phần đã cố định: các bữa đã nấu hoặc giữ nguyên. */
  fixed: { total: Float64Array; mealKcal: Float64Array; mealCarb: Float64Array }
  limits: Limits
  market: Market
  stock: Float64Array
  penaltyOf: (candidate: Candidate) => number
  /** Ngày có đủ 3 bữa thì mới xét phân bố năng lượng giữa các bữa. */
  balanced: boolean
}

export interface Pick {
  meal: number
  candidate: Candidate
  portion: number
  pool: Candidate[]
}

function portionPenalty(role: Role, portion: number): number {
  const { comfortable } = PORTION[role]
  return 1.5 * Math.abs(portion - 1) + (portion > comfortable ? 12 * (portion - comfortable) : 0)
}

const isMain = (role: Role) => role === 'man' || role === 'du-bua'

/** Trùng món, trùng nguồn đạm trong ngày, hoặc hai món cùng nguyên liệu chính trong một bữa. */
function clashBetween(a: Candidate, meal: number, other: Pick): number {
  const b = other.candidate
  if (a.recipe.id === b.recipe.id) return SAME_DISH_SAME_DAY
  let penalty = 0
  if (isMain(a.recipe.role) && isMain(b.recipe.role) && a.proteinSource === b.proteinSource) penalty += SAME_PROTEIN_SAME_DAY
  if (meal === other.meal) for (const id of a.bulk) if (b.bulk.includes(id)) penalty += SAME_BULK_SAME_MEAL
  return penalty
}

export class DayState {
  readonly picks: Pick[] = []
  private readonly total: Float64Array
  private readonly mealKcal: Float64Array
  private readonly mealCarb: Float64Array
  private readonly need: Float64Array
  private spend = 0
  private readonly scratch = new Float64Array(V_SIZE)

  constructor(private readonly problem: DayProblem) {
    this.total = problem.fixed.total.slice()
    this.mealKcal = problem.fixed.mealKcal.slice()
    this.mealCarb = problem.fixed.mealCarb.slice()
    this.need = new Float64Array(problem.market.size)
  }

  clone(): DayState {
    const copy = new DayState(this.problem)
    for (const pick of this.picks) copy.add({ ...pick })
    return copy
  }

  add(pick: Pick, at = this.picks.length): void {
    this.picks.splice(at, 0, pick)
    this.apply(pick, 1)
  }

  remove(at: number): Pick {
    const [pick] = this.picks.splice(at, 1)
    this.apply(pick!, -1)
    return pick!
  }

  private apply({ meal, candidate, portion }: Pick, sign: 1 | -1): void {
    const { market, stock } = this.problem
    const amount = sign * portion
    for (let i = 0; i < V_SIZE; i++) this.total[i]! += candidate.perPortion[i]! * amount
    this.mealKcal[meal]! += candidate.perPortion[V.kcal]! * amount
    this.mealCarb[meal]! += candidate.perPortion[V.carb]! * amount
    for (const { index, grams } of candidate.buy) {
      const before = this.need[index]!
      const after = Math.max(0, before + grams * amount)
      this.spend += market.price(index, after, stock) - market.price(index, before, stock)
      this.need[index] = after
    }
  }

  private clash(candidate: Candidate, meal: number): number {
    let penalty = 0
    for (const other of this.picks) penalty += clashBetween(candidate, meal, other)
    return penalty
  }

  /** Điểm nếu thêm món này, chưa tính phần không đổi của các món còn lại. */
  private scoreWith(candidate: Candidate, portion: number, meal: number): number {
    const { market, stock, limits, balanced } = this.problem
    const { perPortion } = candidate
    for (let i = 0; i < V_SIZE; i++) this.scratch[i] = this.total[i]! + perPortion[i]! * portion
    const kcal = this.mealKcal[meal]!
    const carb = this.mealCarb[meal]!
    this.mealKcal[meal] = kcal + perPortion[V.kcal]! * portion
    this.mealCarb[meal] = carb + perPortion[V.carb]! * portion
    let score = scoreNutrition(this.scratch, this.mealKcal, this.mealCarb, limits, balanced)
    this.mealKcal[meal] = kcal
    this.mealCarb[meal] = carb

    let spend = this.spend
    for (const { index, grams } of candidate.buy) {
      const before = this.need[index]!
      spend += market.price(index, before + grams * portion, stock) - market.price(index, before, stock)
    }
    score += spend * COST + portionPenalty(candidate.recipe.role, portion)
    return score
  }

  /** Món và khẩu phần tốt nhất cho một chỗ trống. */
  best(meal: number, candidates: Iterable<Candidate>): { candidate: Candidate; portion: number; score: number } | null {
    let best: { candidate: Candidate; portion: number; score: number } | null = null
    for (const candidate of candidates) {
      const own = this.problem.penaltyOf(candidate) + this.clash(candidate, meal)
      for (const portion of candidate.portions) {
        const score = this.scoreWith(candidate, portion, meal) + own
        if (!best || score < best.score) best = { candidate, portion, score }
      }
    }
    return best
  }

  /** Điểm đầy đủ của cả ngày, để so các cách xếp khác nhau. */
  score(): number {
    const { limits, balanced, penaltyOf } = this.problem
    let score = scoreNutrition(this.total, this.mealKcal, this.mealCarb, limits, balanced) + this.spend * COST
    this.picks.forEach((pick, i) => {
      score += penaltyOf(pick.candidate) + portionPenalty(pick.candidate.recipe.role, pick.portion)
      if (pick.meal === SNACK_MEAL) score += EXTRA_SNACK
      for (let j = 0; j < i; j++) score += clashBetween(pick.candidate, pick.meal, this.picks[j]!)
    })
    return score
  }

  /** Không vượt giới hạn cứng nào. */
  isSafe(): boolean {
    return hardPenalty(this.total, this.mealCarb, this.problem.limits) === 0
  }

  /** Thêm món này rồi thì cả ngày còn an toàn không. */
  isSafeWith(meal: number, candidate: Candidate, portion: number): boolean {
    this.add({ meal, candidate, portion, pool: [] })
    const safe = this.isSafe()
    this.remove(this.picks.length - 1)
    return safe
  }

  /** Ba bữa chính chưa đủ calo, đạm, hoặc phải ăn khẩu phần quá lớn mới đủ. */
  isStretched(): boolean {
    const { limits } = this.problem
    return (
      this.total[V.kcal]! < limits.kcal * 0.95 ||
      this.total[V.protein]! < limits.protein * 0.95 ||
      this.picks.some((pick) => pick.portion > PORTION[pick.candidate.recipe.role].comfortable)
    )
  }

  needs(): Float64Array {
    return this.need
  }
}

const pickOne = <T>(list: T[], rng: () => number): T => list[Math.floor(rng() * list.length)]!

function randomStart(problem: DayProblem, rng: () => number): DayState {
  const state = new DayState(problem)
  for (const { meal, oneDish, set, oneDishChance } of problem.open) {
    const pools = oneDish.length > 0 && (set.length === 0 || rng() < oneDishChance) ? [oneDish] : set
    for (const pool of pools) state.add({ meal, pool, candidate: pickOne(pool, rng), portion: 1 })
  }
  return state
}

/** Lần lượt thay từng món bằng lựa chọn tốt hơn, đến khi không cải thiện được nữa. */
function descend(state: DayState, optionsFor: (pick: Pick) => Iterable<Candidate>, sweeps: number): number {
  let score = state.score()
  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let i = 0; i < state.picks.length; i++) {
      const old = state.remove(i)
      const found = state.best(old.meal, optionsFor(old))!
      state.add({ ...old, candidate: found.candidate, portion: found.portion }, i)
    }
    const next = state.score()
    if (next > score - 0.01) return next
    score = next
  }
  return score
}

function addSnacks(state: DayState, snacks: Candidate[]): void {
  let count = state.picks.filter((pick) => pick.meal === SNACK_MEAL).length
  while (snacks.length > 0 && count < MAX_SNACKS && state.isStretched()) {
    const before = state.score()
    const found = state.best(SNACK_MEAL, snacks)!
    state.add({ meal: SNACK_MEAL, pool: snacks, candidate: found.candidate, portion: found.portion })
    descend(state, (pick) => [pick.candidate], 3)
    if (state.score() >= before) {
      state.remove(state.picks.length - 1)
      descend(state, (pick) => [pick.candidate], 3)
      return
    }
    count++
  }
}

/** Tìm cách xếp tốt nhất cho các bữa đang trống của một ngày. `null` khi không cách nào giữ được giới hạn cứng. */
export function searchDay(problem: DayProblem, rng: () => number): { picks: Pick[]; score: number; needs: Float64Array } | null {
  const sample = (pick: Pick) => {
    if (pick.pool.length <= SAMPLE) return pick.pool
    const options = [pick.candidate]
    while (options.length < SAMPLE) options.push(pickOne(pick.pool, rng))
    return options
  }

  let best: DayState | null = null
  let bestScore = Infinity
  let bestSafe = false
  for (let restart = 0; restart < RESTARTS; restart++) {
    const state = randomStart(problem, rng)
    descend(state, sample, MAX_SWEEPS)
    addSnacks(state, problem.snacks)
    const score = state.score()
    const safe = state.isSafe()
    if (!best || (safe === bestSafe ? score < bestScore : safe)) {
      best = state
      bestScore = score
      bestSafe = safe
    }
  }
  descend(best!, (pick) => pick.pool, 2)
  addSnacks(best!, problem.snacks)
  return best!.isSafe() ? { picks: best!.picks, score: best!.score(), needs: best!.needs() } : null
}
