import { describe, expect, test } from 'vitest'
import { INGREDIENTS } from '../../src/data/ingredients'
import { portionText, stockText, unitOptions } from '../../src/domain/units'
import { ingredient, recipe } from './fixtures'

const byId = (id: string) => INGREDIENTS.find((i) => i.id === id)!
const labels = (id: string) => unitOptions(byId(id)).map((u) => u.label)

describe('unitOptions', () => {
  test('luôn có gram, rồi đơn vị quen dùng, rồi đơn vị bán', () => {
    expect(labels('trung-ga')).toEqual(['g', 'quả'])
    expect(labels('rau-muong')).toEqual(['g', 'bó'])
    expect(labels('bun')[0]).toBe('g')
  })

  test('đơn vị bán theo cân thì chỉ cần gram', () => {
    expect(labels('thit-bo')).toEqual(['g'])
    expect(unitOptions(ingredient('gao', { sell: { label: '1kg', grams: 1000, price: 1 } })).map((u) => u.label)).toEqual(['g'])
  })

  test('đơn vị dùng và đơn vị bán trùng tên thì chỉ hiện một', () => {
    const item = ingredient('x', { sell: { label: 'củ', grams: 150, price: 1 }, unit: { label: 'củ', grams: 150 } })
    expect(unitOptions(item)).toEqual([{ label: 'g', grams: 1 }, { label: 'củ', grams: 150 }])
  })
})

describe('stockText', () => {
  test('ghi theo đơn vị quen dùng, không có thì ghi gram', () => {
    expect(stockText(byId('trung-ga'), 58 * 6)).toBe('6 quả')
    expect(stockText(byId('thit-bo'), 300)).toBe('300g')
    expect(stockText(byId('rau-muong'), 600)).toBe('600g')
  })
  test('còn quá ít so với một đơn vị thì ghi gram', () => {
    expect(stockText(byId('trung-ga'), 5)).toBe('5g')
  })
  test('không rõ bao nhiêu', () => {
    expect(stockText(byId('trung-ga'), null)).toBe('có, chưa rõ lượng')
  })
})

test('portionText gọi đúng cách gọi của món', () => {
  expect(portionText(recipe('com', [], { serving: 'bát' }), 1.5)).toBe('1½ bát')
  expect(portionText(recipe('ca', []), 1)).toBe('1 phần')
})
