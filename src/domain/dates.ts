const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

/** Trước giờ này thì thực đơn mới bắt đầu từ hôm nay, sau đó thì từ ngày mai. */
const SAME_DAY_START_BEFORE_HOUR = 9

export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function fromDateKey(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  // Giữa trưa, để đổi giờ mùa hè không làm lệch sang ngày khác.
  return new Date(year, month - 1, day, 12)
}

export function addDays(key: string, days: number): string {
  const date = fromDateKey(key)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

export function dateRange(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(start, i))
}

export function dayLabel(key: string): string {
  return WEEKDAYS[fromDateKey(key).getDay()]!
}

export function shortDate(key: string): string {
  const date = fromDateKey(key)
  return `${date.getDate()}/${date.getMonth() + 1}`
}

export function defaultStart(now: Date): string {
  const today = toDateKey(now)
  return now.getHours() < SAME_DAY_START_BEFORE_HOUR ? today : addDays(today, 1)
}
