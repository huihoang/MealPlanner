import { expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { unitsToBuy } from '../../src/domain/buying'
import { emptyDay } from '../../src/domain/day'
import { buildShopping } from '../../src/domain/shopping'

test('mua đủ theo đơn vị bán, trừ phần đang có', () => {
  expect(unitsToBuy(250, 0, 100)).toBe(3)
  expect(unitsToBuy(250, 100, 100)).toBe(2)
  expect(unitsToBuy(250, 250, 100)).toBe(0)
  expect(unitsToBuy(0, 0, 100)).toBe(0)
})

test('lố chưa tới 3% do làm tròn định lượng thì không bắt mua thêm cả đơn vị', () => {
  expect(unitsToBuy(150.8, 0, 150)).toBe(1)
  expect(unitsToBuy(581, 580, 58)).toBe(0)
  expect(unitsToBuy(156, 0, 150)).toBe(2)
})

test('một quả chuối mua 1 quả, hai quả trứng mua 2 quả', () => {
  const catalog = buildCatalog()
  const buy = (recipeId: string, id: string) =>
    buildShopping({
      plan: { '2026-12-28': { ...emptyDay(), phu: { items: [{ recipeId, portion: 1 }] } } },
      today: '2026-12-28', fridge: {}, catalog, staples: new Set(), conditions: [], bought: {},
    }).groups.flatMap((g) => g.lines).find((l) => l.id === id)!.units
  expect(buy('trai-chuoi', 'chuoi')).toBe(1)
  expect(buy('banh-mi-op-la', 'trung-ga')).toBe(2)
})
