import { grams, quarters } from './format'
import type { Ingredient, Recipe, Unit } from './types'

const GRAM: Unit = { label: 'g', grams: 1 }
const BY_WEIGHT = /^\d+\s?k?g$/
/** Dưới mức này của một đơn vị thì ghi gram dễ hiểu hơn "¼ quả". */
const SMALLEST_COUNT = 0.2

/** Các đơn vị nhập được cho một nguyên liệu. Đơn vị đầu tiên luôn là gram. */
export function unitOptions({ unit, sell }: Ingredient): Unit[] {
  const options = [GRAM]
  for (const candidate of [unit, sell]) {
    if (candidate && !BY_WEIGHT.test(candidate.label) && !options.some((o) => o.label === candidate.label)) {
      options.push({ label: candidate.label, grams: candidate.grams })
    }
  }
  return options
}

/** Lượng trong tủ lạnh, tính theo gram mua về. */
export function stockText({ unit }: Ingredient, stock: number | null): string {
  if (stock === null) return 'có, chưa rõ lượng'
  const count = unit ? stock / unit.grams : 0
  return unit && count >= SMALLEST_COUNT ? `${quarters(count)} ${unit.label}` : grams(stock)
}

export function portionText({ serving = 'phần' }: Recipe, portion: number): string {
  return `${quarters(portion)} ${serving}`
}
