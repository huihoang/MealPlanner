import { beforeAll, describe, expect, test, vi } from 'vitest'
import { person } from '../domain/fixtures'
import { memoryStorage } from './memoryStorage'

let backup: typeof import('../../src/store/backup')
let store: typeof import('../../src/store/store')

beforeAll(async () => {
  vi.stubGlobal('localStorage', memoryStorage())
  backup = await import('../../src/store/backup')
  store = await import('../../src/store/store')
  const app = store.useApp.getState()
  app.saveProfile(person({ conditions: ['gout'], avoidAllergens: ['ca'] }))
  app.generateWeek('2026-12-28', new Date(2026, 11, 28, 8))
  app.setFridge('dau-hu', null)
  app.setPrice('thit-bo', 31000)
  app.addManual('Giấy bạc')
  app.saveRecipe({ name: 'Món của tôi', role: 'man', slots: ['trua'], minutes: 10, items: [{ id: 'dau-hu', g: 100 }], steps: ['Chiên.'] })
  app.toggleCooked('2026-12-28', 'trua')
})

const current = () => store.dataOf(store.useApp.getState())

test('xuất rồi nhập ra đúng trạng thái', () => {
  const result = backup.parseBackup(backup.exportBackup(current()))
  expect(result).toEqual({ ok: true, state: current(), skipped: '' })
})

test('nhận cả "bản cũ" mà app cho tải về khi dữ liệu trên máy không đọc được hết', () => {
  const file = { state: { ...current(), profile: 'hỏng' }, version: 1 }
  expect(backup.parseBackup(JSON.stringify(file))).toEqual({ ok: true, state: { ...current(), profile: null }, skipped: 'hồ sơ' })
})

describe('file hỏng', () => {
  const tamper = (change: (data: Record<string, any>) => void) => {
    const file = JSON.parse(backup.exportBackup(current()))
    change(file)
    return JSON.stringify(file)
  }

  test.each<[string, () => string]>([
    ['file rỗng', () => ''],
    ['không phải JSON', () => 'xin chào'],
    ['JSON của app khác', () => JSON.stringify({ todos: [] })],
    ['dữ liệu lưu của app khác', () => JSON.stringify({ state: { todos: [] }, version: 1 })],
    ['không có phần dữ liệu', () => tamper((f) => delete f.data)],
    ['phiên bản mới hơn', () => tamper((f) => (f.version = 99))],
  ])('%s: báo lỗi tiếng Việt', (_name, text) => {
    const result = backup.parseBackup(text())
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/file/i)
  })

  test.each<[string, (data: Record<string, any>) => void, string]>([
    ['thiếu trường', (f) => delete f.data.plan, 'thực đơn'],
    ['lượng âm', (f) => (f.data.fridge['thit-bo'] = { grams: -5 }), '1 thứ trong tủ lạnh'],
    ['chữ ở chỗ số', (f) => (f.data.profile.weightKg = 'nặng'), 'hồ sơ'],
    ['ngày sai', (f) => (f.data.plan['hôm nay'] = f.data.plan['2026-12-28']), '1 ngày thực đơn'],
    ['hai món hỏng', (f) => f.data.customRecipes.push({ id: 'a' }, { id: 'b' }), '2 món của bạn'],
  ])('%s: vẫn nhập được phần còn lại, nêu rõ phần bị bỏ qua', (_name, change, skipped) => {
    const result = backup.parseBackup(tamper(change))
    expect(result).toMatchObject({ ok: true, skipped })
    if (result.ok) expect(result.state.manual).toEqual(current().manual)
  })
})
