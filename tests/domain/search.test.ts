import { describe, expect, test } from 'vitest'
import { INGREDIENTS } from '../../src/data/ingredients'
import { searchByName } from '../../src/domain/search'

const names = (query: string) => searchByName(INGREDIENTS, query).map((i) => i.name)

describe('searchByName', () => {
  test('gõ không dấu vẫn ra, khớp đầu tên xếp trước', () => {
    expect(names('trung ga')[0]).toBe('Trứng gà')
    expect(names('ca chua')[0]).toBe('Cà chua')
  })
  test('gõ có dấu thì đúng dấu xếp trước', () => {
    expect(names('dừa')[0]).toContain('dừa')
    expect(names('dứa')[0]!.toLowerCase()).toContain('dứa')
    expect(names('cá')[0]).toMatch(/^Cá /)
    expect(names('cà')[0]).toMatch(/^Cà /)
  })
  test('tìm được bằng tên gọi khác', () => {
    expect(names('thịt lợn nạc')[0]).toBe('Thịt heo nạc')
    expect(names('ba roi')[0]).toBe('Thịt ba chỉ')
  })
  test('không khớp hoặc bỏ trống thì không ra gì', () => {
    expect(names('xyz')).toEqual([])
    expect(names('  ')).toEqual([])
  })
})
