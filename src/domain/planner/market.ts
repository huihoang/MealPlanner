import { unitsToBuy } from '../buying'
import { pricePerGram } from '../nutrition'
import type { Catalog, Fridge } from '../types'

/** Đồ trong tủ "không rõ bao nhiêu" thì tạm coi như còn chừng này khi xếp thực đơn. */
const UNKNOWN_AMOUNT_GRAMS = 300

/**
 * Sổ kho của cả tuần: tủ lạnh cộng phần còn thừa khi phải mua nguyên bó, nguyên vỉ.
 * Tiền của một món là tiền phải mua thêm, nên món dùng đồ có sẵn hoặc đồ thừa tự nhiên rẻ hơn.
 */
export class Market {
  private readonly index = new Map<string, number>()
  private readonly unitGrams: Float64Array
  private readonly unitPrice: Float64Array
  readonly size: number

  constructor(catalog: Catalog, staples: ReadonlySet<string>) {
    const sold = [...catalog.ingredients.values()].filter((i) => !staples.has(i.id))
    this.size = sold.length
    this.unitGrams = Float64Array.from(sold, (i) => i.sell.grams)
    this.unitPrice = Float64Array.from(sold, (i) => pricePerGram(i) * i.sell.grams)
    sold.forEach((ingredient, i) => this.index.set(ingredient.id, i))
  }

  /** `undefined` với gia vị cơ bản: coi như luôn có, không tính tiền. */
  indexOf(ingredientId: string): number | undefined {
    return this.index.get(ingredientId)
  }

  stockOf(fridge: Fridge): Float64Array {
    const stock = new Float64Array(this.size)
    for (const [id, { grams }] of Object.entries(fridge)) {
      const i = this.index.get(id)
      if (i !== undefined) stock[i] = grams ?? UNKNOWN_AMOUNT_GRAMS
    }
    return stock
  }

  price(i: number, need: number, stock: Float64Array): number {
    return unitsToBuy(need, stock[i]!, this.unitGrams[i]!) * this.unitPrice[i]!
  }

  /** Mua phần thiếu, trừ phần đã dùng. */
  consume(stock: Float64Array, need: Float64Array): void {
    for (let i = 0; i < this.size; i++) {
      if (need[i]! > 0) stock[i] = Math.max(0, stock[i]! + unitsToBuy(need[i]!, stock[i]!, this.unitGrams[i]!) * this.unitGrams[i]! - need[i]!)
    }
  }
}
