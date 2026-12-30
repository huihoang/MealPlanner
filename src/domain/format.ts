import type { Ingredient } from './types'

/** "12.500" và "1.234,5". Phần lẻ đúng 3 số thì không rõ là phần lẻ hay hàng nghìn, nên không nhận. */
const DOT_GROUPS = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,(?!\d{3}$)\d+)?$/
/** "12,500": nhiều người viết hàng nghìn bằng dấu phẩy. */
const COMMA_GROUPS = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.(?!\d{3}$)\d+)?$/
const PLAIN = /^\d+(?:[.,]\d+)?$/

/** Đọc số người Việt hay gõ: "1,5", "1.5", "12.500", "12,500". Trả `null` nếu không phải số không âm. */
export function parseNumber(input: string): number | null {
  const text = input.trim()
  let plain = ''
  if (DOT_GROUPS.test(text)) plain = text.replaceAll('.', '').replace(',', '.')
  else if (COMMA_GROUPS.test(text)) plain = text.replaceAll(',', '')
  else if (PLAIN.test(text)) plain = text.replace(',', '.')
  const value = Number(plain || NaN)
  return Number.isFinite(value) ? value : null
}

/** Khoá tìm kiếm: bỏ dấu, thường hoá, gộp khoảng trắng. */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replace(/\s+/g, ' ')
    .trim()
}

export function num(value: number, digits = 1): string {
  return value.toLocaleString('vi-VN', { maximumFractionDigits: digits })
}

export function money(vnd: number): string {
  return `${num(Math.round(vnd), 0)}đ`
}

/** Tiền ước lượng: làm tròn đến nghìn đồng, dưới 10.000đ thì đến trăm đồng. */
export function roughMoney(vnd: number): string {
  const step = vnd < 10_000 ? 100 : 1000
  return money(Math.round(vnd / step) * step)
}

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }

/** Số đếm theo phần tư: 1.5 thành "1½". */
export function quarters(count: number): string {
  const rounded = count >= 10 ? Math.round(count) : Math.round(count * 4) / 4
  const whole = Math.floor(rounded)
  const fraction = FRACTIONS[String(rounded - whole)] ?? ''
  if (whole === 0) return fraction || '0'
  return `${num(whole, 0)}${fraction}`
}

export function grams(value: number): string {
  if (value >= 1000) return `${num(value / 1000, 2)}kg`
  return `${num(value, value < 10 ? 1 : 0)}g`
}

/** Lượng trong công thức: `edibleGrams` là gram phần ăn được. */
export function formatQty(ingredient: Ingredient, edibleGrams: number): string {
  const { unit, edible } = ingredient
  if (!unit) return grams(edibleGrams)
  const count = edibleGrams / edible / unit.grams
  return count < 0.2 ? grams(edibleGrams) : `${quarters(count)} ${unit.label}`
}
