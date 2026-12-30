import { useEffect, useMemo, useState } from 'react'
import { toDateKey } from '../domain/dates'
import type { DayContext } from '../domain/day'
import { autoPlanBlock, computeTargets, type Targets } from '../domain/targets'
import { catalogOf, useApp, type AppState } from '../store/store'

/** Ngày hôm nay, tự đổi khi để app mở qua nửa đêm. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey(new Date()))
  useEffect(() => {
    const update = () => setToday(toDateKey(new Date()))
    const timer = setInterval(update, 30_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return today
}

export interface Model extends DayContext {
  app: AppState
  today: string
  staples: ReadonlySet<string>
  /** Lý do app không tự lên thực đơn cho hồ sơ này. */
  block: string | null
  /** Ngữ cảnh để đánh giá cả ngày: không có mục tiêu nếu mục tiêu chung không áp dụng được cho người này. */
  dayContext: DayContext
}

export function useModel(): Model {
  const app = useApp()
  const today = useToday()
  const { profile, customIngredients, customRecipes, prices, staples } = app
  const catalog = useMemo(() => catalogOf({ customIngredients, customRecipes, prices }), [customIngredients, customRecipes, prices])
  const stapleSet = useMemo(() => new Set(staples), [staples])
  return useMemo(() => {
    const now = new Date()
    const targets: Targets | null = profile && computeTargets(profile, now)
    const block = profile && autoPlanBlock(profile, now)
    return { app, today, catalog, profile, targets, staples: stapleSet, block, dayContext: { profile, catalog, targets: block ? null : targets } }
  }, [app, today, catalog, profile, stapleSet])
}
