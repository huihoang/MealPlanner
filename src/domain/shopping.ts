import { unitsToBuy } from './buying'
import { mealNeeds } from './fridge'
import { money, num, quarters } from './format'
import { ALL_SLOTS, type Aisle, type Catalog, type Condition, type Fridge, type Plan } from './types'

export const AISLE_LABEL: Record<Aisle, string> = {
  'thit-ca': 'Thịt cá', 'rau-cu': 'Rau củ quả', 'trung-sua': 'Trứng, sữa, đậu hũ', 'do-kho': 'Đồ khô', 'gia-vi': 'Gia vị',
}
const AISLES = Object.keys(AISLE_LABEL) as Aisle[]

/** Lượng đã mua và đã cộng vào tủ. `units: 0` là thứ người dùng kiểm lại thấy còn đủ. */
export interface Bought {
  units: number
  grams: number
  cost: number
  /** Ngày đánh dấu. */
  on?: string
}

export interface ManualItem {
  id: string
  name: string
  done: boolean
}

export interface ShopLine {
  id: string
  name: string
  /** `kiem-lai`: có trong tủ nhưng không rõ còn bao nhiêu. */
  status: 'can-mua' | 'kiem-lai' | 'da-mua'
  units: number
  unitLabel: string
  grams: number
  cost: number
}

export interface ShoppingList {
  groups: { aisle: Aisle; lines: ShopLine[] }[]
  /** Tiền còn phải mua, đã làm tròn theo đơn vị bán. */
  total: number
  boughtTotal: number
  checkCount: number
}

export interface ShoppingInput {
  plan: Plan
  today: string
  fridge: Fridge
  catalog: Catalog
  staples: ReadonlySet<string>
  conditions: Condition[]
  bought: Record<string, Bought>
}

export function buildShopping({ plan, today, fridge, catalog, staples, conditions, bought }: ShoppingInput): ShoppingList {
  const needs = new Map<string, number>()
  for (const [date, day] of Object.entries(plan)) {
    if (date < today) continue
    for (const slot of ALL_SLOTS) {
      if (day[slot].cooked) continue
      for (const [id, grams] of mealNeeds(day[slot], catalog, conditions)) needs.set(id, (needs.get(id) ?? 0) + grams)
    }
  }

  const lines: ShopLine[] = []
  for (const [id, need] of needs) {
    if (staples.has(id)) continue
    const { name, sell } = catalog.ingredients.get(id)!
    const stock = fridge[id]
    if (stock?.grams === null) {
      if (!bought[id]) lines.push({ id, name, status: 'kiem-lai', units: 0, unitLabel: sell.label, grams: 0, cost: 0 })
      continue
    }
    const units = unitsToBuy(need, stock?.grams ?? 0, sell.grams)
    if (units > 0) lines.push({ id, name, status: 'can-mua', units, unitLabel: sell.label, grams: units * sell.grams, cost: units * sell.price })
  }
  for (const [id, item] of Object.entries(bought)) {
    const ingredient = catalog.ingredients.get(id)
    const { units, grams, cost } = item
    if (ingredient) lines.push({ id, name: ingredient.name, status: 'da-mua', unitLabel: ingredient.sell.label, units, grams, cost })
  }

  const rank = { 'can-mua': 0, 'kiem-lai': 1, 'da-mua': 2 }
  lines.sort((a, b) => a.name.localeCompare(b.name, 'vi') || rank[a.status] - rank[b.status])
  const sum = (status: ShopLine['status']) => lines.filter((l) => l.status === status).reduce((total, l) => total + l.cost, 0)
  return {
    groups: AISLES.map((aisle) => ({ aisle, lines: lines.filter((l) => catalog.ingredients.get(l.id)!.aisle === aisle) })).filter((g) => g.lines.length > 0),
    total: sum('can-mua'),
    boughtTotal: sum('da-mua'),
    checkCount: lines.filter((l) => l.status === 'kiem-lai').length,
  }
}

/** "300g" với hàng cân ký, "2 bó" với hàng đếm được, "1½ quả" với hàng bán từng nửa quả. */
export function unitText({ units, unitLabel }: Pick<ShopLine, 'units' | 'unitLabel'>): string {
  const weight = /^(\d+)g$/.exec(unitLabel)
  if (weight) {
    const grams = units * Number(weight[1])
    return grams >= 1000 ? `${num(grams / 1000, 2)}kg` : `${num(grams, 0)}g`
  }
  if (unitLabel.startsWith('nửa ')) return units === 1 ? unitLabel : `${quarters(units / 2)} ${unitLabel.slice(4)}`
  if (/^\d/.test(unitLabel)) return units === 1 ? unitLabel : `${units} × ${unitLabel}`
  return `${units} ${unitLabel}`
}

export function shoppingText(list: ShoppingList, manual: ManualItem[]): string {
  const blocks = list.groups.map(({ aisle, lines }) => {
    const open = lines.filter((l) => l.status !== 'da-mua')
    if (open.length === 0) return null
    return [AISLE_LABEL[aisle], ...open.map((l) => `- ${l.name}: ${l.status === 'kiem-lai' ? 'kiểm lại trong tủ' : unitText(l)}`)].join('\n')
  })
  const extra = manual.filter((item) => !item.done)
  if (extra.length > 0) blocks.push(['Mua thêm', ...extra.map((item) => `- ${item.name}`)].join('\n'))
  return ['Đi chợ', ...blocks.filter((block) => block !== null), `Ước tính: ${money(list.total)}`].join('\n\n')
}
