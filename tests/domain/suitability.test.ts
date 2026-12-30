import { describe, expect, test } from 'vitest'
import { checkRecipe, isSuitable } from '../../src/domain/suitability'
import { computeTargets } from '../../src/domain/targets'
import type { Profile } from '../../src/domain/types'
import { catalogOf, ingredient, nutrients, person, recipe, TODAY } from './fixtures'

const catalog = catalogOf([
  ingredient('nuoc-mam', { name: 'Nước mắm', nutrition: nutrients({ sodium: 7720 }), animal: true, allergens: ['ca'], salty: true }),
  ingredient('muoi', { name: 'Muối', nutrition: nutrients({ sodium: 38758 }), salty: true }),
  ingredient('thit', { name: 'Thịt heo', nutrition: nutrients({ kcal: 139, protein: 19, fat: 7, satFat: 2.5 }), animal: true, meat: true, purine: 'vua' }),
  ingredient('ba-chi', { name: 'Thịt ba chỉ', nutrition: nutrients({ kcal: 260, protein: 16, fat: 21, satFat: 7.3 }), animal: true, meat: true, purine: 'vua' }),
  ingredient('gan', { name: 'Gan heo', nutrition: nutrients({ kcal: 116, protein: 19 }), animal: true, meat: true, purine: 'cao' }),
  ingredient('dau-hu', { name: 'Đậu hũ', nutrition: nutrients({ kcal: 95, protein: 11, fat: 5.4 }), allergens: ['dau-nanh'] }),
  ingredient('gao', { name: 'Gạo tẻ', nutrition: nutrients({ kcal: 344, carb: 75.9, protein: 7.9 }) }),
  ingredient('duong', { name: 'Đường', nutrition: nutrients({ kcal: 397, carb: 99, sugar: 99 }), addedSugar: true }),
  ingredient('la-la', { name: 'Lá lạ', nutrition: null, animal: null, allergens: null, purine: null }),
  ingredient('rau-rung', { name: 'Rau rừng', nutrition: null }),
])
// Nữ 40 tuổi, 160cm, 55kg, vận động vừa: 1.840 kcal
const woman = (overrides: Partial<Profile> = {}) => person({ birthYear: 1986, sex: 'nu', heightCm: 160, weightKg: 55, ...overrides })
const check = (items: [string, number][], profile: Profile | null) =>
  checkRecipe(recipe('mon', items), profile, profile && computeTargets(profile, TODAY), catalog)

test('chưa có hồ sơ thì món nào cũng dùng được', () => {
  expect(check([['gan', 200], ['nuoc-mam', 50]], null)).toEqual({ ok: true, reasons: [], missing: [], unsure: [], byShare: false })
})

describe('vegan và nguyên liệu phải tránh', () => {
  test('vegan loại cả nước mắm và nêu rõ tên', () => {
    const result = check([['dau-hu', 150], ['nuoc-mam', 5]], woman({ vegan: true }))
    expect(result.ok).toBe(false)
    expect(result.reasons[0]).toMatch(/nước mắm/i)
    expect(check([['dau-hu', 150], ['muoi', 1]], woman({ vegan: true })).ok).toBe(true)
  })

  test('tránh nhóm cá thì loại luôn món có nước mắm', () => {
    const profile = woman({ avoidAllergens: ['ca'] })
    expect(check([['thit', 100], ['nuoc-mam', 5]], profile).ok).toBe(false)
    expect(check([['thit', 100], ['muoi', 1]], profile).ok).toBe(true)
  })

  test('tránh đúng một nguyên liệu', () => {
    expect(check([['dau-hu', 100]], woman({ avoidIngredients: ['dau-hu'] })).reasons[0]).toMatch(/đậu hũ/i)
  })
})

describe('gout', () => {
  const gout = woman({ conditions: ['gout'] })
  test('loại nội tạng dù chỉ một ít', () => {
    expect(check([['gan', 10]], gout).reasons[0]).toMatch(/purin/i)
  })
  test('một phần không quá 40% của 150g thịt cá', () => {
    expect(check([['thit', 60]], gout).ok).toBe(true)
    expect(check([['thit', 61]], gout).ok).toBe(false)
  })
  test('nước mắm làm gia vị không bị loại', () => {
    expect(check([['thit', 50], ['nuoc-mam', 5]], gout).ok).toBe(true)
  })
})

describe('cao huyết áp', () => {
  const highBloodPressure = woman({ conditions: ['huyet-ap'] })
  test('xét sau khi app đã giảm mặn', () => {
    // 15g nước mắm = 1.158 mg, giảm còn 695 mg, dưới mốc 800 mg
    expect(check([['dau-hu', 100], ['nuoc-mam', 15]], highBloodPressure).ok).toBe(true)
    expect(check([['dau-hu', 100], ['nuoc-mam', 18]], highBloodPressure).reasons[0]).toMatch(/natri/i)
  })
  test('không bệnh thì món mặn không bị gắn nhãn', () => {
    expect(check([['dau-hu', 100], ['nuoc-mam', 18]], woman()).ok).toBe(true)
  })
})

describe('tiểu đường', () => {
  const diabetes = woman({ conditions: ['tieu-duong'] })
  test('cơm trắng một bát vẫn dùng được', () => {
    expect(check([['gao', 55]], diabetes).ok).toBe(true)
  })
  test('món quá nhiều bột đường hoặc quá ngọt thì không hợp', () => {
    expect(check([['gao', 130]], diabetes).reasons[0]).toMatch(/bột đường/i)
    expect(check([['duong', 30]], diabetes).reasons.join()).toMatch(/đường/i)
  })
})

test('mỡ máu cao loại món nhiều béo bão hoà', () => {
  const highLipid = woman({ conditions: ['mo-mau'] })
  expect(check([['ba-chi', 100]], highLipid).reasons[0]).toMatch(/béo bão hoà/i)
  expect(check([['thit', 100]], highLipid).ok).toBe(true)
})

describe('nguyên liệu người dùng tự thêm còn thiếu dữ liệu', () => {
  test('nêu tên để app không tự chọn món này', () => {
    const result = check([['la-la', 50]], woman({ vegan: true }))
    expect(result.missing).toEqual(['Lá lạ'])
  })
})

describe('mốc 40% là quy ước của app', () => {
  test('nói theo mức cả ngày, không phán là không hợp với bệnh', () => {
    const cases: [[string, number][], Profile][] = [
      [[['thit', 80]], woman({ conditions: ['gout'] })],
      [[['dau-hu', 100], ['nuoc-mam', 18]], woman({ conditions: ['huyet-ap'] })],
      [[['gao', 130]], woman({ conditions: ['tieu-duong'] })],
      [[['duong', 30]], woman({ conditions: ['tieu-duong'] })],
      [[['ba-chi', 100]], woman({ conditions: ['mo-mau'] })],
    ]
    for (const [items, profile] of cases) {
      const { reasons, byShare } = check(items, profile)
      expect(reasons).toHaveLength(1)
      expect(reasons[0]).toMatch(/một phần, quá 40% mức cả ngày của bạn/)
      expect(reasons[0]).not.toMatch(/không hợp/)
      expect(byShare).toBe(true)
    }
  })

  test('nguyên liệu phải tránh thì không liên quan tới mốc này', () => {
    expect(check([['gan', 10]], woman({ conditions: ['gout'] })).byShare).toBe(false)
  })
})

describe('món thiếu dữ liệu có được coi là hợp với người này không', () => {
  test.each<[string, Partial<Profile>]>([
    ['thuần chay', { vegan: true }],
    ['tránh nhóm dị ứng', { avoidAllergens: ['tom-cua'] }],
    ['gout', { conditions: ['gout'] }],
    ['cao huyết áp', { conditions: ['huyet-ap'] }],
  ])('%s: thiếu đúng thứ cần để xét thì chưa coi là hợp', (_name, overrides) => {
    const fit = check([['dau-hu', 100], ['la-la', 50]], woman(overrides))
    expect(fit).toMatchObject({ ok: true, unsure: ['Lá lạ'] })
    expect(isSuitable(fit)).toBe(false)
  })

  test('không phải kiêng gì, hoặc thứ còn thiếu không liên quan, thì vẫn hợp', () => {
    expect(isSuitable(check([['la-la', 50]], woman()))).toBe(true)
    expect(isSuitable(check([['la-la', 50]], null))).toBe(true)
    // Biết chắc là rau, chỉ chưa có số liệu dinh dưỡng.
    expect(isSuitable(check([['rau-rung', 50]], woman({ vegan: true, avoidAllergens: ['ca'] })))).toBe(true)
    expect(isSuitable(check([['rau-rung', 50]], woman({ conditions: ['huyet-ap'] })))).toBe(false)
  })
})

test('nguyên liệu không còn trong app thì không lộ mã nội bộ', () => {
  expect(check([['nl-my6klgrgg7cd', 50]], woman()).missing).toEqual(['nguyên liệu không còn trong app'])
})

test('nhiều lý do thì nêu đủ', () => {
  const result = check([['ba-chi', 120], ['nuoc-mam', 30]], woman({ vegan: true, conditions: ['mo-mau', 'huyet-ap'] }))
  expect(result.reasons.length).toBe(3)
})
