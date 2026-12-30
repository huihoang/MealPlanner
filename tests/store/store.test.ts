import { beforeEach, describe, expect, test, vi } from 'vitest'
import { dateRange } from '../../src/domain/dates'
import { emptyDay, evaluateDay } from '../../src/domain/day'
import { buildShopping } from '../../src/domain/shopping'
import type { Ingredient, Recipe } from '../../src/domain/types'
import { nutrients, person } from '../domain/fixtures'
import { memoryStorage } from './memoryStorage'

const KEY = 'smart-meal-planner'
const now = new Date(2026, 11, 28, 8)
const TODAY = '2026-12-28'

async function load(initial: Record<string, string> = {}) {
  vi.resetModules()
  const storage = memoryStorage(initial)
  vi.stubGlobal('localStorage', storage)
  const { useApp, catalogOf, dataOf } = await import('../../src/store/store')
  return { app: useApp, storage, dataOf, catalog: () => catalogOf(useApp.getState()) }
}
type Loaded = Awaited<ReturnType<typeof load>>

let app: Loaded['app']
let storage: Loaded['storage']
let catalog: Loaded['catalog']
let dataOf: Loaded['dataOf']
const state = () => app.getState()

beforeEach(async () => {
  ;({ app, storage, catalog, dataOf } = await load())
})

const shopping = () => {
  const { plan, fridge, staples, bought, profile } = state()
  return buildShopping({ plan, today: TODAY, fridge, catalog: catalog(), staples: new Set(staples), conditions: profile?.conditions ?? [], bought })
}
const line = (id: string) => shopping().groups.flatMap((g) => g.lines).filter((l) => l.id === id)

describe('tạo thực đơn tuần', () => {
  test('chưa có hồ sơ thì không tạo gì', () => {
    state().generateWeek(TODAY, now)
    expect(state().plan).toEqual({})
  })

  test('làm 7 ngày liên tiếp từ ngày bắt đầu, mỗi lần bấm ra một thực đơn khác', () => {
    state().saveProfile(person())
    state().generateWeek(TODAY, now)
    const first = state().plan
    expect(Object.keys(first)).toEqual(dateRange(TODAY, 7))
    state().generateWeek(TODAY, now)
    expect(state().plan).not.toEqual(first)
  })

  test('thay bữa chưa nấu từ ngày bắt đầu trở đi, giữ ngày trước đó và bữa đã nấu', () => {
    state().saveProfile(person())
    state().generateWeek(TODAY, now)
    state().toggleCooked('2026-12-31', 'trua')
    const before = structuredClone(state().plan)
    state().generateWeek('2026-12-30', now)
    const after = state().plan
    expect(after['2026-12-28']).toEqual(before['2026-12-28'])
    expect(after['2026-12-29']).toEqual(before['2026-12-29'])
    expect(after['2026-12-31']!.trua).toEqual(before['2026-12-31']!.trua)
    expect(after['2026-12-31']!.toi).not.toEqual(before['2026-12-31']!.toi)
    expect(Object.keys(after)).toEqual(dateRange(TODAY, 9))
  })

  test('chỉ có một thực đơn sắp tới: bắt đầu sớm hơn thì các ngày thừa phía sau bị bỏ', () => {
    state().saveProfile(person())
    state().generateWeek('2027-01-02', now)
    state().generateWeek(TODAY, now)
    expect(Object.keys(state().plan)).toEqual(dateRange(TODAY, 7))
  })

  test('hồ sơ cần bác sĩ chỉ định thì không tự tạo', () => {
    state().saveProfile(person({ specialCare: true }))
    state().generateWeek(TODAY, now)
    expect(state().plan).toEqual({})
  })

  test('màn hình để mở qua đêm rồi mới bấm: không tạo cho ngày đã qua', () => {
    state().saveProfile(person())
    state().generateWeek('2026-12-27', now)
    expect(Object.keys(state().plan)).toEqual(dateRange(TODAY, 7))
  })
})

describe('bỏ các bữa sắp tới', () => {
  test('giữ ngày đã qua và bữa đã nấu, hoàn tác thì về như cũ', () => {
    state().saveProfile(person())
    state().generateWeek(TODAY, now)
    state().toggleCooked('2026-12-31', 'trua')
    const before = state().plan
    const undo = state().clearUpcoming('2026-12-30')
    const after = state().plan
    expect(Object.keys(after)).toEqual(['2026-12-28', '2026-12-29', '2026-12-31'])
    expect(after['2026-12-29']).toEqual(before['2026-12-29'])
    expect(after['2026-12-31']).toEqual({ ...emptyDay(), trua: before['2026-12-31']!.trua })
    undo()
    expect(state().plan).toEqual(before)
  })
})

describe('sửa thực đơn', () => {
  test('thêm vào ngày chưa có thực đơn, đổi khẩu phần, thay món, bỏ món', () => {
    state().addItem(TODAY, 'trua', { recipeId: 'pho-bo', portion: 1 })
    expect(state().plan[TODAY]!.trua.items).toEqual([{ recipeId: 'pho-bo', portion: 1 }])
    state().setPortion(TODAY, 'trua', 0, 1.25)
    state().swapItem(TODAY, 'trua', 0, { recipeId: 'pho-ga', portion: 1.5 })
    expect(state().plan[TODAY]!.trua.items).toEqual([{ recipeId: 'pho-ga', portion: 1.5 }])
    state().removeItem(TODAY, 'trua', 0)
    expect(state().plan[TODAY]!.trua.items).toEqual([])
  })

  test('khẩu phần luôn trong khoảng 0,25 đến 5', () => {
    state().addItem(TODAY, 'trua', { recipeId: 'pho-bo', portion: 1 })
    state().setPortion(TODAY, 'trua', 0, 0)
    expect(state().plan[TODAY]!.trua.items[0]!.portion).toBe(0.25)
    state().setPortion(TODAY, 'trua', 0, 99)
    expect(state().plan[TODAY]!.trua.items[0]!.portion).toBe(5)
  })

  test('thêm món vào bữa app để trống thì bỏ lý do trống', () => {
    const day = emptyDay()
    day.sang.emptyReason = 'Không còn món nào hợp'
    app.setState({ plan: { [TODAY]: day } })
    state().addItem(TODAY, 'sang', { recipeId: 'pho-bo', portion: 1 })
    expect(state().plan[TODAY]!.sang.emptyReason).toBeUndefined()
  })

  test('bữa đã nấu thì không sửa được, phải hoàn tác trước', () => {
    state().addItem(TODAY, 'trua', { recipeId: 'pho-bo', portion: 1 })
    state().toggleCooked(TODAY, 'trua')
    state().removeItem(TODAY, 'trua', 0)
    state().setPortion(TODAY, 'trua', 0, 2)
    state().addItem(TODAY, 'trua', { recipeId: 'pho-ga', portion: 1 })
    expect(state().plan[TODAY]!.trua.items).toEqual([{ recipeId: 'pho-bo', portion: 1 }])
  })
})

describe('đã nấu', () => {
  test('trừ tủ lạnh, bấm lại thì trả về đúng như cũ', () => {
    state().setFridge('thit-bo', 300)
    state().addItem(TODAY, 'trua', { recipeId: 'pho-bo', portion: 1 })
    state().toggleCooked(TODAY, 'trua')
    expect(state().fridge['thit-bo']!.grams).toBeCloseTo(300 - 80 / 0.98)
    state().toggleCooked(TODAY, 'trua')
    expect(state().fridge['thit-bo']!.grams).toBeCloseTo(300)
    expect(state().plan[TODAY]!.trua.cooked).toBeUndefined()
  })

  test('nhớ bệnh đã khai lúc nấu, để đổi hồ sơ sau đó không làm đổi bữa đã ăn', () => {
    state().addItem(TODAY, 'trua', { recipeId: 'pho-bo', portion: 1 })
    state().toggleCooked(TODAY, 'trua')
    expect(state().plan[TODAY]!.trua.cookedFor).toEqual([])
    const sodium = () => evaluateDay(state().plan[TODAY]!, { profile: state().profile, targets: null, catalog: catalog() }).total.sodium
    const eaten = sodium()
    state().saveProfile(person({ conditions: ['huyet-ap'] }))
    expect(sodium()).toBe(eaten)
    state().toggleCooked(TODAY, 'trua')
    expect(state().plan[TODAY]!.trua).toEqual({ items: [{ recipeId: 'pho-bo', portion: 1 }] })
    expect(sodium()).toBeLessThan(eaten)
  })

  test('bữa trống thì không đánh dấu được', () => {
    app.setState({ plan: { [TODAY]: emptyDay() } })
    state().toggleCooked(TODAY, 'trua')
    expect(state().plan[TODAY]!.trua.cooked).toBeUndefined()
  })
})

describe('đi chợ', () => {
  beforeEach(() => state().addItem(TODAY, 'trua', { recipeId: 'thit-rim-tieu', portion: 1 }))

  test('đánh dấu mua thì cộng vào tủ, bỏ dấu thì trừ lại', () => {
    expect(line('thit-heo-nac')[0]).toMatchObject({ status: 'can-mua', units: 2 })
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    expect(state().fridge['thit-heo-nac']).toEqual({ grams: 200 })
    expect(line('thit-heo-nac').map((l) => l.status)).toEqual(['da-mua'])
    state().toggleBought('thit-heo-nac', 'da-mua', TODAY)
    expect(state().fridge['thit-heo-nac']).toBeUndefined()
    expect(line('thit-heo-nac').map((l) => l.status)).toEqual(['can-mua'])
  })

  test('bấm nhanh hai lần không cộng hai lần', () => {
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    expect(state().fridge['thit-heo-nac']).toEqual({ grams: 200 })
  })

  test('mua thêm lần nữa vì thực đơn tăng thì cộng dồn', () => {
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    state().addItem('2026-12-29', 'trua', { recipeId: 'thit-rim-tieu', portion: 2 })
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    expect(state().bought['thit-heo-nac']).toMatchObject({ units: 4, grams: 400 })
    expect(state().fridge['thit-heo-nac']).toEqual({ grams: 400 })
  })

  test('đã nấu bằng đồ vừa mua thì chưa bỏ dấu được, hoàn tác bữa nấu rồi mới bỏ được', () => {
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    state().toggleCooked(TODAY, 'trua')
    const left = state().fridge['thit-heo-nac']
    expect(state().toggleBought('thit-heo-nac', 'da-mua', TODAY)).toBe(false)
    expect(state().bought['thit-heo-nac']).toBeDefined()
    expect(state().fridge['thit-heo-nac']).toEqual(left)

    state().toggleCooked(TODAY, 'trua')
    expect(state().toggleBought('thit-heo-nac', 'da-mua', TODAY)).toBe(true)
    expect(state().bought).toEqual({})
    expect(state().fridge['thit-heo-nac']).toBeUndefined()
  })

  test('có sẵn nhiều hơn lượng vừa mua thì bỏ dấu vẫn trừ đúng, dù đã nấu', () => {
    state().addItem(TODAY, 'toi', { recipeId: 'thit-rim-tieu', portion: 2 })
    state().setFridge('thit-heo-nac', 250)
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    const bought = state().bought['thit-heo-nac']!.grams
    state().toggleCooked(TODAY, 'trua')
    const cooked = state().plan[TODAY]!.trua.cooked!['thit-heo-nac']!
    state().toggleBought('thit-heo-nac', 'da-mua', TODAY)
    expect(250 + bought - cooked).toBeGreaterThanOrEqual(bought)
    expect(state().fridge['thit-heo-nac']!.grams).toBeCloseTo(250 - cooked)
  })

  describe('tạo thực đơn mới', () => {
    const line = { units: 2, grams: 200, cost: 29000 }

    test('tuần sau: dấu của tuần cũ được dọn, đồ vẫn trong tủ', () => {
      state().saveProfile(person())
      state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
      state().generateWeek('2027-01-04', new Date(2027, 0, 3, 20))
      expect(state().bought).toEqual({})
      expect(state().fridge['thit-heo-nac']).toEqual({ grams: 200 })
      expect(shopping().boughtTotal).toBe(0)
    })

    test('đang đi chợ thì giữ dấu của hôm nay, còn "còn đủ" phải kiểm lại vì lượng cần đã khác', () => {
      state().saveProfile(person())
      state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
      app.setState((s) => ({ bought: { ...s.bought, 'ca-chua': { units: 0, grams: 0, cost: 0, on: TODAY }, 'dua-leo': line } }))
      state().generateWeek(TODAY, now)
      expect(Object.keys(state().bought)).toEqual(['thit-heo-nac'])
    })
  })

  test('thứ cần kiểm lại: còn đủ thì đánh dấu, hết rồi thì chuyển thành phải mua', () => {
    state().setFridge('thit-heo-nac', null)
    state().toggleBought('thit-heo-nac', 'kiem-lai', TODAY)
    expect(line('thit-heo-nac').map((l) => [l.status, l.units])).toEqual([['da-mua', 0]])
    expect(state().fridge['thit-heo-nac']).toEqual({ grams: null })
    state().toggleBought('thit-heo-nac', 'da-mua', TODAY)
    state().removeFridge('thit-heo-nac')
    expect(line('thit-heo-nac').map((l) => l.status)).toEqual(['can-mua'])
  })

  test('mục tự thêm và dọn mục đã mua', () => {
    state().addManual('  Giấy bạc ')
    state().addManual('   ')
    state().addManual('Khăn giấy')
    expect(state().manual.map((m) => m.name)).toEqual(['Giấy bạc', 'Khăn giấy'])
    state().addManual('x'.repeat(9000))
    expect(state().manual[2]!.name).toHaveLength(200)
    state().removeManual(state().manual[2]!.id)
    state().toggleManual(state().manual[0]!.id)
    state().toggleBought('thit-heo-nac', 'can-mua', TODAY)
    state().clearBought()
    expect(state().manual.map((m) => m.name)).toEqual(['Khăn giấy'])
    expect(state().bought).toEqual({})
    expect(state().fridge['thit-heo-nac']).toEqual({ grams: 200 })
  })
})

describe('món và nguyên liệu tự thêm', () => {
  const own: Omit<Recipe, 'id'> = { name: 'Món của tôi', role: 'man', slots: ['trua'], minutes: 10, items: [{ id: 'thit-bo', g: 100 }], steps: ['Xào.'] }

  test('xoá món đang có trong thực đơn: thực đơn và đi chợ vẫn tính được', () => {
    const id = state().saveRecipe(own)
    state().addItem(TODAY, 'trua', { recipeId: id, portion: 1 })
    state().deleteRecipe(id)
    expect(catalog().recipes.get(id)).toMatchObject({ name: 'Món của tôi', deleted: true })
    expect(evaluateDay(state().plan[TODAY]!, { profile: null, targets: null, catalog: catalog() }).total.protein).toBeGreaterThan(20)
    expect(line('thit-bo')).toHaveLength(1)
  })

  const wild: Omit<Ingredient, 'id'> = {
    name: 'Rau rừng', aisle: 'rau-cu', edible: 1, sell: { label: 'bó', grams: 200, price: 8000 }, nutrition: nutrients({ kcal: 30, protein: 3 }),
    animal: false, allergens: [], purine: 'thap', source: 'Bạn tự thêm',
  }

  test('xoá nguyên liệu tự thêm: món đang dùng nó vẫn tính đủ và vẫn nhắc mua, hoàn tác thì về như cũ', () => {
    const ingredientId = state().saveIngredient(wild)
    const id = state().saveRecipe({ ...own, items: [{ id: ingredientId, g: 100 }, { id: 'thit-bo', g: 50 }] })
    state().addItem(TODAY, 'trua', { recipeId: id, portion: 1 })
    state().setFridge(ingredientId, 100)
    state().toggleStaple(ingredientId)
    const before = dataOf(state())

    const undo = state().deleteIngredient(ingredientId)
    expect(catalog().ingredients.get(ingredientId)).toMatchObject({ name: 'Rau rừng', deleted: true })
    expect(state().fridge[ingredientId]).toBeUndefined()
    expect(state().staples).not.toContain(ingredientId)
    const { total } = evaluateDay(state().plan[TODAY]!, { profile: null, targets: null, catalog: catalog() })
    expect(total.missing).toEqual([])
    expect(total.protein).toBeCloseTo(11.55 + 3, 1)
    expect(line(ingredientId).map((l) => l.name)).toEqual(['Rau rừng'])

    undo()
    expect(catalog().ingredients.get(ingredientId)!.deleted).toBeFalsy()
    expect(state().fridge).toEqual(before.fridge)
    expect(state().staples).toEqual(before.staples)
  })

  test('sửa giá trong phần sửa nguyên liệu thì giá mới được dùng, dù trước đó đã sửa giá ở Đi chợ', () => {
    const id = state().saveIngredient(wild)
    state().setPrice(id, 9000)
    state().saveIngredient({ ...wild, id, sell: { ...wild.sell, price: 12000 } })
    expect(catalog().ingredients.get(id)!.sell.price).toBe(12000)
  })

  test('sửa món có sẵn rồi khôi phục ra đúng bản gốc', () => {
    const original = catalog().recipes.get('pho-bo')!
    state().saveRecipe({ ...original, name: 'Phở nhà mình' })
    expect(catalog().recipes.get('pho-bo')!.name).toBe('Phở nhà mình')
    state().restoreRecipe('pho-bo')
    expect(catalog().recipes.get('pho-bo')).toEqual(original)
  })

  test('không xoá được món có sẵn', () => {
    state().deleteRecipe('pho-bo')
    expect(catalog().recipes.get('pho-bo')!.deleted).toBeUndefined()
  })

  test('sửa giá rồi đặt lại giá gốc', () => {
    const price = catalog().ingredients.get('thit-bo')!.sell.price
    state().setPrice('thit-bo', 40000)
    expect(catalog().ingredients.get('thit-bo')!.sell.price).toBe(40000)
    state().setPrice('thit-bo', null)
    expect(catalog().ingredients.get('thit-bo')!.sell.price).toBe(price)
  })

  test('gia vị luôn có: bật tắt được, bỏ ra thì vào danh sách đi chợ', () => {
    state().addItem(TODAY, 'trua', { recipeId: 'thit-rim-tieu', portion: 1 })
    expect(line('nuoc-mam')).toEqual([])
    state().toggleStaple('nuoc-mam')
    expect(line('nuoc-mam')).toHaveLength(1)
  })
})

describe('lưu trên trình duyệt', () => {
  test('mở lại app thì còn nguyên dữ liệu', async () => {
    state().saveProfile(person())
    state().setFridge('thit-bo', 300)
    state().generateWeek(TODAY, now)
    const saved = state().plan
    const again = await load({ [KEY]: storage.getItem(KEY)! })
    expect(again.app.getState().profile).toEqual(person())
    expect(again.app.getState().fridge).toEqual({ 'thit-bo': { grams: 300 } })
    expect(again.app.getState().plan).toEqual(saved)
  })

  const lost = async () => (await import('../../src/store/storage')).useStorageStatus.getState().lost

  test.each([
    ['không phải JSON', '{hỏng'],
    ['sai cấu trúc', JSON.stringify({ state: { plan: 'x' }, version: 1 })],
    ['không có gì đọc được', JSON.stringify([1, 2])],
  ])('dữ liệu %s: app vẫn mở với dữ liệu trống, bản hỏng được giữ lại', async (_name, raw) => {
    const broken = await load({ [KEY]: raw })
    expect(broken.app.getState().plan).toEqual({})
    expect(broken.storage.getItem(`${KEY}.hong`)).toBe(raw)
    expect(await lost()).toMatchObject({ raw })
  })

  test('hỏng vài mục thì chỉ bỏ đúng những mục đó, còn lại giữ nguyên, và nói rõ mất gì', async () => {
    state().saveProfile(person())
    state().setFridge('thit-bo', 300)
    state().addItem(TODAY, 'trua', { recipeId: 'pho-bo', portion: 1 })
    const good = state().saveRecipe({ name: 'Món của tôi', role: 'man', slots: ['trua'], minutes: 10, items: [{ id: 'thit-bo', g: 100 }], steps: ['Xào.'] })
    const file = JSON.parse(storage.getItem(KEY)!)
    file.state.customRecipes.push({ ...file.state.customRecipes[0], id: 'mon-dai', steps: ['x'.repeat(6000)] })
    file.state.plan['2026-12-29'] = { sang: 'hỏng' }
    file.state.plan['2026-13-45'] = file.state.plan[TODAY]
    file.state.fridge['trung-ga'] = { grams: -5 }
    const raw = JSON.stringify(file)

    const again = await load({ [KEY]: raw })
    const now = again.app.getState()
    expect(now.profile).toEqual(person())
    expect(now.fridge).toEqual({ 'thit-bo': { grams: 300 } })
    expect(Object.keys(now.plan)).toEqual([TODAY])
    expect(now.customRecipes.map((r) => r.id)).toEqual([good])
    expect(again.storage.getItem(`${KEY}.hong`)).toBe(raw)
    expect(await lost()).toEqual({ raw, what: '2 ngày thực đơn, 1 thứ trong tủ lạnh, 1 món của bạn' })
  })

  test('khác số phiên bản thì vẫn đọc phần đọc được, và giữ lại bản gốc', async () => {
    state().setFridge('thit-bo', 300)
    const file = JSON.parse(storage.getItem(KEY)!)
    const raw = JSON.stringify({ ...file, version: 7 })
    const again = await load({ [KEY]: raw })
    expect(again.app.getState().fridge).toEqual({ 'thit-bo': { grams: 300 } })
    expect(again.storage.getItem(`${KEY}.hong`)).toBe(raw)
    expect(await lost()).toBeNull()
  })

  test('trình duyệt không cho lưu thì app vẫn dùng được và báo cho người dùng', async () => {
    const { useStorageStatus } = await import('../../src/store/storage')
    storage.setItem = () => { throw new Error('QuotaExceededError') }
    state().setFridge('thit-bo', 300)
    expect(state().fridge).toEqual({ 'thit-bo': { grams: 300 } })
    expect(useStorageStatus.getState().failed).toBe(true)
  })
})
