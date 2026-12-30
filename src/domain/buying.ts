/**
 * Định lượng trong công thức là số đã làm tròn: một quả chuối ghi 98g, chia lại ra 1,005 quả.
 * Thiếu chưa tới mức này thì coi như đủ, để không phải mua thêm cả quả, cả bó vì vài gram.
 */
export const ROUNDING_SLACK = 0.03

/** Số đơn vị bán phải mua khi cần `need` gram và đang có `stock` gram. */
export function unitsToBuy(need: number, stock: number, unitGrams: number): number {
  const short = need * (1 - ROUNDING_SLACK) - stock
  return short <= 1e-6 ? 0 : Math.ceil(short / unitGrams - 1e-6)
}
