import { addDays } from './dates'
import { evaluateDay, type DayContext } from './day'
import { checkRecipe } from './suitability'
import { ALL_SLOTS, MAIN_SLOTS, type DayPlan, type Plan } from './types'

const hasFood = (day: DayPlan) => ALL_SLOTS.some((slot) => day[slot].items.length > 0)

/** Ngày đầu của 7 ngày hiện ra khi mở app: trọn tuần thực đơn đang chạy, và luôn thấy phần sắp tới. */
export function defaultWindow(plan: Plan, today: string): string {
  const upcoming = Object.keys(plan).filter((date) => date >= today && hasFood(plan[date]!)).sort()
  const last = upcoming.at(-1)
  if (!last) return today
  const start = addDays(last, -6)
  return start < upcoming[0]! ? start : upcoming[0]!
}

export function weekSummary(plan: Plan, dates: string[], ctx: DayContext): { days: number; cost: number; avgKcal: number | null } {
  const days = dates.flatMap((date) => (plan[date] && hasFood(plan[date]) ? [plan[date]] : []))
  const reports = days.map((day) => ({ day, report: evaluateDay(day, ctx) }))
  const full = reports.filter(({ day }) => MAIN_SLOTS.every((slot) => day[slot].items.length > 0))
  return {
    days: days.length,
    cost: reports.reduce((sum, { report }) => sum + report.cost, 0),
    avgKcal: full.length > 0 ? full.reduce((sum, { report }) => sum + report.total.kcal, 0) / full.length : null,
  }
}

export interface DayConcerns {
  /** Bữa chưa nấu. */
  meals: number
  /** Món không hợp hồ sơ trong các bữa đó. */
  dishes: number
  /** Tổng cả ngày vượt giới hạn của bệnh, trong khi còn bữa chưa nấu để đổi. */
  over: boolean
}

/** `dayCtx` khác `ctx` khi mục tiêu chung không áp dụng được cho cả ngày của người này. */
export function dayConcerns(day: DayPlan, ctx: DayContext, dayCtx: DayContext = ctx): DayConcerns {
  const open = ALL_SLOTS.map((slot) => day[slot]).filter((meal) => !meal.cooked && meal.items.length > 0)
  const dishes = open.flatMap((meal) => meal.items).filter(({ recipeId }) => {
    const recipe = ctx.catalog.recipes.get(recipeId)
    return recipe && !checkRecipe(recipe, ctx.profile, ctx.targets, ctx.catalog).ok
  })
  return {
    meals: open.length,
    dishes: dishes.length,
    over: open.length > 0 && evaluateDay(day, dayCtx).hard.some((issue) => issue.key !== 'mon'),
  }
}

/** Thực đơn từ hôm nay trở đi còn đúng với người này không, thường hỏi sau khi đổi hồ sơ. */
export function planConcerns(plan: Plan, today: string, ctx: DayContext, dayCtx: DayContext = ctx): { meals: number; dishes: number; days: number } {
  const days = Object.entries(plan).filter(([date]) => date >= today).map(([, day]) => dayConcerns(day, ctx, dayCtx))
  return {
    meals: days.reduce((sum, day) => sum + day.meals, 0),
    dishes: days.reduce((sum, day) => sum + day.dishes, 0),
    days: days.filter((day) => day.over).length,
  }
}

/** Tạo thực đơn mới từ `start` sẽ thay bao nhiêu bữa và giữ lại bao nhiêu bữa đã nấu. */
export function replaceSummary(plan: Plan, start: string): { replaced: number; kept: number } {
  const meals = Object.entries(plan)
    .filter(([date]) => date >= start)
    .flatMap(([, day]) => ALL_SLOTS.map((slot) => day[slot]))
    .filter((meal) => meal.items.length > 0)
  const kept = meals.filter((meal) => meal.cooked).length
  return { replaced: meals.length - kept, kept }
}
