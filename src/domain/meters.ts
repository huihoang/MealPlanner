import type { DayReport } from './day'
import { num } from './format'
import { SOFT } from './rules'
import type { Targets } from './targets'

export interface NutrientMeter {
  key: string
  label: string
  /** Lượng thực tế, ví dụ "92 g". */
  text: string
  /** Mức nên đạt, ví dụ "từ 78 g". */
  aim: string
  /** `over` là vượt giới hạn của bệnh, `notice` là chưa đạt mục tiêu. */
  state: 'ok' | 'notice' | 'over'
  verdict: string
  /** Vị trí trên thang 0–1. */
  fill: number
  zone: [number, number]
}

interface Row {
  key: string
  label: string
  unit: string
  value: number
  low: number
  /** `null` là không có mức tối đa. */
  high: number | null
  /** Mục tiêu nằm giữa vùng nên đạt. Thiếu hay dư thì tính so với nó. */
  goal?: number
  aim: string
}

/** Chừa chỗ bên phải vùng nên đạt để thấy được phần vượt. */
const HEADROOM = 1.3

export function nutrientMeters({ total, hard, soft }: DayReport, targets: Targets): NutrientMeter[] {
  const { kcal, protein, carb, fat, fiber, sodium, addedSugar, satFatMax, meatCap } = targets
  const between = ({ min, max }: { min: number; max: number }) => `${num(min, 0)}–${num(max, 0)} g`
  const rows: Row[] = [
    { key: 'kcal', label: 'Năng lượng', unit: 'kcal', value: total.kcal, low: kcal * (1 - SOFT.kcalTolerance), high: kcal * (1 + SOFT.kcalTolerance), goal: kcal, aim: `khoảng ${num(kcal, 0)} kcal` },
    { key: 'protein', label: 'Đạm', unit: 'g', value: total.protein, low: protein * SOFT.proteinMin, high: null, goal: protein, aim: `khoảng ${num(protein, 0)} g trở lên` },
    { key: 'carb', label: 'Tinh bột đường', unit: 'g', value: total.carb, low: carb.min, high: carb.max, aim: between(carb) },
    { key: 'fat', label: 'Chất béo', unit: 'g', value: total.fat, low: fat.min, high: fat.max, aim: between(fat) },
    { key: 'fiber', label: 'Chất xơ', unit: 'g', value: total.fiber, low: fiber, high: null, aim: `từ ${num(fiber, 0)} g` },
    { key: 'sodium', label: 'Muối (natri)', unit: 'mg', value: total.sodium, low: 0, high: sodium.max, aim: `dưới ${num(sodium.max, 0)} mg` },
    { key: 'addedSugar', label: 'Đường thêm vào', unit: 'g', value: total.addedSugar, low: 0, high: addedSugar.max, aim: `dưới ${num(addedSugar.max, 0)} g` },
  ]
  if (satFatMax !== null) {
    rows.push({ key: 'satFat', label: 'Béo bão hoà', unit: 'g', value: total.satFat, low: 0, high: satFatMax, aim: `dưới ${num(satFatMax, 0)} g` })
  }
  if (meatCap !== null) {
    rows.push({ key: 'meat', label: 'Thịt, cá', unit: 'g', value: total.meat, low: 0, high: meatCap, aim: `dưới ${num(meatCap, 0)} g` })
  }

  const incomplete = soft.some((issue) => issue.key === 'incomplete')
  const uncounted = total.missing.length > 0
  return rows.map(({ key, label, unit, value, low, high, goal, aim }) => {
    // Đạt hay không là do evaluateDay quyết định, ở đây chỉ diễn đạt lại.
    const heavyMeal = key === 'carb' && hard.some((issue) => issue.key.startsWith('carb-'))
    const isHard = heavyMeal || hard.some((issue) => issue.key === key)
    const waiting = incomplete && value < low
    // Thứ chưa có số liệu chỉ làm tổng cao thêm: đã đủ thì vẫn đủ, đã dư thì vẫn dư, còn lại chưa kết luận được.
    const unsure = uncounted && (high === null ? value < low : value <= high)
    const isSoft = waiting || unsure || soft.some((issue) => issue.key === key)
    const gap = (amount: number) => `${num(amount, 0)} ${unit}`
    const scale = (high ?? low * HEADROOM) * HEADROOM
    const at = (amount: number) => Math.min(1, Math.max(0, amount / scale))

    let verdict = 'Đạt'
    if (isHard || isSoft) {
      if (high !== null && value > high) verdict = `Dư ${gap(value - (goal ?? high))}`
      else if (heavyMeal) verdict = 'Một bữa quá nhiều'
      else if (unsure) verdict = 'Chưa tính hết'
      else if (waiting) verdict = 'Chưa đủ bữa'
      else verdict = `Thiếu ${gap((goal ?? low) - value)}`
    }
    return {
      key, label, text: `${num(value, 0)} ${unit}`, aim, verdict,
      state: isHard ? 'over' : isSoft ? 'notice' : 'ok',
      fill: at(value),
      zone: [at(low), high === null ? 1 : at(high)],
    }
  })
}
