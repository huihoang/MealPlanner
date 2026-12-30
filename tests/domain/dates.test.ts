import { describe, expect, test } from 'vitest'
import { addDays, dateRange, dayLabel, defaultStart, shortDate, toDateKey } from '../../src/domain/dates'

describe('ngày luôn theo giờ địa phương', () => {
  test('sát nửa đêm vẫn ra đúng ngày', () => {
    expect(toDateKey(new Date(2026, 11, 28, 23, 30))).toBe('2026-12-28')
    expect(toDateKey(new Date(2026, 11, 28, 0, 30))).toBe('2026-12-28')
  })

  test('cộng ngày qua tháng và năm', () => {
    expect(addDays('2026-12-28', 6)).toBe('2027-01-03')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  test('cộng ngày không lệch khi đổi giờ mùa hè', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08')
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02')
  })

  test('tên thứ và ngày ngắn', () => {
    expect(dayLabel('2026-12-28')).toBe('Thứ 2')
    expect(dayLabel('2027-01-03')).toBe('Chủ nhật')
    expect(shortDate('2026-12-28')).toBe('28/12')
    expect(shortDate('2027-01-03')).toBe('3/1')
  })

  test('dateRange gồm đủ số ngày', () => {
    expect(dateRange('2026-12-30', 3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })
})

test('thực đơn mặc định bắt đầu hôm nay nếu còn trước 9 giờ, sau đó là ngày mai', () => {
  expect(defaultStart(new Date(2026, 11, 28, 8, 59))).toBe('2026-12-28')
  expect(defaultStart(new Date(2026, 11, 28, 9, 0))).toBe('2026-12-29')
  expect(defaultStart(new Date(2026, 11, 31, 22, 0))).toBe('2027-01-01')
})
