import { describe, expect, test } from 'vitest'
import { ageOf, autoPlanBlock, bmiOf, computeTargets, goalBlocks } from '../../src/domain/targets'
import type { Profile } from '../../src/domain/types'

const today = new Date(2026, 11, 28)

function person(overrides: Partial<Profile> = {}): Profile {
  return {
    birthYear: 1991, sex: 'nam', heightCm: 170, weightKg: 65, activity: 'vua', conditions: [], goal: 'giu-can',
    vegan: false, avoidAllergens: [], avoidIngredients: [], specialCare: false, snacks: true, ...overrides,
  }
}

describe('năng lượng và đạm người lớn', () => {
  test('giữ cân: Mifflin-St Jeor nhân hệ số vận động, đạm ít nhất 15% năng lượng', () => {
    const t = computeTargets(person(), today)
    expect(t.kcal).toBe(2390)
    expect(t.protein).toBe(90)
  })

  test('giảm cân: bớt 500 kcal, đạm 1,4 g/kg', () => {
    const t = computeTargets(person({ birthYear: 1996, sex: 'nu', heightCm: 158, weightKg: 60, activity: 'nhe', goal: 'giam-can' }), today)
    expect(t.kcal).toBe(1260)
    expect(t.protein).toBe(84)
  })

  test('giảm cân không bao giờ xuống dưới 1.200 kcal với nữ, 1.500 kcal với nam', () => {
    const woman = person({ birthYear: 1986, sex: 'nu', heightCm: 155, weightKg: 60, activity: 'it', goal: 'giam-can' })
    expect(computeTargets(woman, today).kcal).toBe(1200)
    const man = person({ birthYear: 1976, heightCm: 160, weightKg: 65, activity: 'nhe', goal: 'giam-can' })
    expect(computeTargets(man, today).kcal).toBe(1500)
  })

  test('từ 60 tuổi chỉ bớt tối đa 300 kcal, đạm tính theo cân nặng ở BMI 25 nếu thừa cân', () => {
    const t = computeTargets(person({ birthYear: 1966, sex: 'nu', heightCm: 155, weightKg: 70, activity: 'nhe', goal: 'giam-can' }), today)
    expect(t.kcal).toBe(1360)
    expect(t.protein).toBe(84)
  })

  test('từ 60 tuổi giữ cân vẫn cần ít nhất 1,2 g đạm/kg', () => {
    const t = computeTargets(person({ birthYear: 1956, sex: 'nu', heightCm: 160, weightKg: 62, activity: 'it' }), today)
    expect(t.protein).toBe(74)
  })

  test('tập gym tăng cơ: thêm 10% năng lượng, đạm 1,8 g/kg', () => {
    const t = computeTargets(person({ birthYear: 2001, heightCm: 175, weightKg: 70, activity: 'nhieu', goal: 'tang-co' }), today)
    expect(t.kcal).toBe(3180)
    expect(t.protein).toBe(126)
  })
})

describe('dưới 18 tuổi theo bảng khuyến nghị Việt Nam 2016', () => {
  test.each([
    [2020, 'nu', 'it', 1270, 32, 1300],
    [2018, 'nam', 'nhe', 1600, 40, 1600],
    [2016, 'nam', 'vua', 2150, 50, 1900],
    [2013, 'nu', 'nhieu', 2580, 60, 2000],
    [2010, 'nam', 'nhieu', 3140, 74, 2000],
  ] as const)('sinh %d, %s, vận động %s: %d kcal, %dg đạm, natri %d mg', (birthYear, sex, activity, kcal, protein, sodium) => {
    const t = computeTargets(person({ birthYear, sex, activity, heightCm: 140, weightKg: 35 }), today)
    expect(t.kcal).toBe(kcal)
    expect(t.protein).toBe(protein)
    expect(t.sodium).toMatchObject({ max: sodium, hard: false })
    expect(t.carb.min).toBe(Math.round((kcal * 0.55) / 4))
    expect(t.fat.max).toBe(Math.round((kcal * 0.3) / 9))
  })

  test('đủ 18 tuổi thì tính như người lớn', () => {
    expect(computeTargets(person({ birthYear: 2008 }), today).kcal).not.toBe(2820)
  })
})

describe('giới hạn theo bệnh', () => {
  // Nữ 40 tuổi, 160cm, 58kg, vận động vừa, giữ cân: 1.900 kcal
  const woman = (conditions: Profile['conditions']) =>
    computeTargets(person({ birthYear: 1986, sex: 'nu', heightCm: 160, weightKg: 58, activity: 'vua', conditions }), today)

  test('không bệnh: mọi giới hạn đều mềm', () => {
    const t = woman([])
    expect(t.kcal).toBe(1890)
    expect(t.sodium).toEqual({ max: 2000, hard: false })
    expect(t.addedSugar.hard).toBe(false)
    expect(t.addedSugar.max).toBeCloseTo(47.25)
    expect(t.carbCap).toBeNull()
    expect(t.satFatMax).toBeNull()
    expect(t.meatCap).toBeNull()
  })

  test('tiểu đường: trần bột đường 50% năng lượng, mỗi bữa 40% của trần, đường thêm 5%', () => {
    const t = woman(['tieu-duong'])
    expect(t.carbCap).toEqual({ day: 236.25, meal: 94.5 })
    expect(t.carb).toEqual({ min: 189, max: 236 })
    expect(t.addedSugar).toEqual({ max: 23.625, hard: true })
  })

  test('cao huyết áp: natri cứng 2.000 mg, cố đạt 1.500 mg', () => {
    expect(woman(['huyet-ap']).sodium).toEqual({ max: 2000, aim: 1500, hard: true })
  })

  test('mỡ máu cao: béo bão hoà không quá 7% năng lượng', () => {
    expect(woman(['mo-mau']).satFatMax).toBeCloseTo(14.7)
  })

  test('gout: thịt cá không quá 150g mỗi ngày', () => {
    expect(woman(['gout']).meatCap).toBe(150)
  })

  test('nhiều bệnh thì áp dụng mọi giới hạn cùng lúc', () => {
    const t = woman(['tieu-duong', 'huyet-ap', 'gout', 'mo-mau'])
    expect(t.carbCap).not.toBeNull()
    expect(t.sodium.hard).toBe(true)
    expect(t.meatCap).toBe(150)
    expect(t.satFatMax).not.toBeNull()
  })
})

describe('mục tiêu bị chặn và lý do', () => {
  test('mức sàn cao hơn mức giữ cân thì không cho giảm cân', () => {
    const p = person({ birthYear: 1956, sex: 'nu', heightCm: 150, weightKg: 45, activity: 'it', goal: 'giam-can' })
    expect(goalBlocks(p, today)['giam-can']).toMatch(/1\.200/)
    // Vẫn lỡ chọn thì tính như giữ cân, không bao giờ cho ăn nhiều hơn mức giữ cân.
    expect(computeTargets(p, today).kcal).toBe(1050)
  })

  test('thiếu cân thì không cho giảm cân', () => {
    const p = person({ heightCm: 170, weightKg: 50 })
    expect(bmiOf(p)).toBeCloseTo(17.3, 1)
    expect(goalBlocks(p, today)['giam-can']).toMatch(/BMI/)
    expect(goalBlocks(p, today)['tang-co']).toBeUndefined()
  })

  test('dưới 18 tuổi không giảm cân, không tăng cơ', () => {
    const p = person({ birthYear: 2010, goal: 'tang-co' })
    expect(ageOf(p, today)).toBe(16)
    expect(Object.keys(goalBlocks(p, today)).sort()).toEqual(['giam-can', 'tang-co'])
    expect(computeTargets(p, today).kcal).toBe(2820)
  })

  test('người bình thường không bị chặn gì', () => {
    expect(goalBlocks(person(), today)).toEqual({})
  })
})

describe('khi nào app không tự lên thực đơn', () => {
  test.each([
    ['bệnh thận, mang thai hoặc theo chỉ định bác sĩ', person({ specialCare: true })],
    ['dưới 6 tuổi', person({ birthYear: 2022, heightCm: 100, weightKg: 16 })],
    ['dưới 18 tuổi có bệnh', person({ birthYear: 2012, conditions: ['tieu-duong'] })],
  ])('%s', (_name, p) => {
    expect(autoPlanBlock(p, today)).toMatch(/bác sĩ|6 tuổi/)
  })

  test('người lớn có bệnh thì vẫn được', () => {
    expect(autoPlanBlock(person({ conditions: ['tieu-duong', 'gout'] }), today)).toBeNull()
  })
})

test('mỗi con số đều có giải thích và nguồn', () => {
  const t = computeTargets(person({ conditions: ['tieu-duong', 'huyet-ap', 'gout', 'mo-mau'] }), today)
  expect(t.notes.map((n) => n.key)).toEqual(['kcal', 'protein', 'carb', 'fat', 'fiber', 'sodium', 'addedSugar', 'satFat', 'meat'])
  for (const note of t.notes) {
    expect(note.why.length).toBeGreaterThan(15)
    expect(note.source.length).toBeGreaterThan(3)
  }
  // Mốc do app tự đặt phải nói rõ là quy ước.
  expect(t.notes.find((n) => n.key === 'meat')!.source).toMatch(/quy ước/i)
  expect(t.notes.find((n) => n.key === 'carb')!.source).toMatch(/quy ước/i)
})
