import type { Activity, Condition, Goal, Role, Sex } from './types'

/**
 * Mọi con số dinh dưỡng của app nằm ở đây, kèm nguồn.
 * Bảng nguồn đầy đủ: docs/data-sources.md. Số nào ghi "quy ước" là app tự đặt, không phải ngưỡng y khoa.
 */

export const SOURCES = {
  rda: 'Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam 2016, Viện Dinh dưỡng',
  mifflin: 'Công thức Mifflin-St Jeor, 1990',
  obesity: 'Hướng dẫn AHA/ACC/TOS 2013',
  proteinLoss: 'Leidy và cộng sự, 2015',
  proteinGym: 'Hiệp hội Dinh dưỡng Thể thao Quốc tế, 2017',
  proteinAge: 'Nhóm nghiên cứu PROT-AGE, 2013',
  amdr: 'Khoảng phân bố của Viện Y học Hoa Kỳ',
  fiber: 'IOM và FAO',
  sugar: 'Tổ chức Y tế Thế giới, 2015',
  sodium: 'Tổ chức Y tế Thế giới, 2012',
  sodiumHigh: 'Hướng dẫn AHA/ACC 2025',
  satFat: 'Chế độ TLC, Viện Tim, Phổi, Máu Hoa Kỳ',
  gout: 'Quy ước của app, theo hướng hạn chế thịt cá của Hội Thấp khớp học Hoa Kỳ',
  carbDiabetes: 'Quy ước của app, ở phía thấp của mức 45–60% mà Hiệp hội tiểu đường châu Âu khuyên',
} as const

export const ACTIVITY_FACTOR: Record<Activity, number> = { it: 1.2, nhe: 1.375, vua: 1.55, nhieu: 1.725 }

export const ADULT_AGE = 18
export const SENIOR_AGE = 60
export const MIN_AGE = 6

export const WEIGHT_LOSS = {
  deficit: 500,
  seniorDeficit: 300,
  floor: { nu: 1200, nam: 1500 } satisfies Record<Sex, number>,
  /** Sàn phải thấp hơn mức giữ cân ít nhất từng này thì giảm cân mới có ý nghĩa. */
  minGap: 150,
  minBmi: 18.5,
}

export const MUSCLE_SURPLUS = 1.1

export const PROTEIN_PER_KG: Record<Goal, number> = { 'giu-can': 1.13, 'giam-can': 1.4, 'tang-co': 1.8 }
export const SENIOR_PROTEIN_PER_KG = 1.2
export const MIN_PROTEIN_ENERGY = 0.15
/** Thừa cân thì tính đạm theo cân nặng ở BMI này. */
export const PROTEIN_REFERENCE_BMI = 25

export const ENERGY_SHARE = {
  adult: { carb: [0.45, 0.65], fat: [0.2, 0.35] },
  child: { carb: [0.55, 0.65], fat: [0.2, 0.3] },
  diabetes: { carb: [0.4, 0.5] },
} as const

export const FIBER_PER_1000_KCAL = 14

export const SODIUM = { max: 2000, hypertensionAim: 1500 }
export const ADDED_SUGAR_SHARE = { normal: 0.1, diabetes: 0.05 }
export const SAT_FAT_SHARE_HIGH_LIPID = 0.07
export const DIABETES_CARB_CAP = { dayShare: 0.5, mealShareOfDay: 0.4 }
export const GOUT_MEAT_CAP = 150

/** Quy ước: một phần món dùng quá tỉ lệ này của giới hạn cả ngày thì không hợp. */
export const DISH_SHARE_OF_DAY = 0.4

/** App tự giảm gia vị trong công thức: nhân lượng gốc với hệ số này. */
export const SALT_FACTOR: Partial<Record<Condition, number>> = { 'huyet-ap': 0.6 }
export const SUGAR_FACTOR: Partial<Record<Condition, number>> = { 'tieu-duong': 0.5 }

export const SOFT = { kcalTolerance: 0.1, proteinMin: 0.9 }

export const PORTION_STEP = 0.25
/** Khẩu phần app được tự chọn. Vượt `comfortable` thì thêm bữa phụ hợp lý hơn là ăn thêm. */
export const PORTION: Record<Role, { min: number; max: number; comfortable: number }> = {
  man: { min: 0.5, max: 2, comfortable: 1.5 },
  'tinh-bot': { min: 0.5, max: 2.5, comfortable: 2 },
  'du-bua': { min: 0.75, max: 1.5, comfortable: 1.25 },
  'rau-canh': { min: 1, max: 1, comfortable: 1 },
  phu: { min: 1, max: 1, comfortable: 1 },
}
export const MAX_SNACKS = 3

type Level = 'nhe' | 'vua' | 'nang'
export const CHILD_LEVEL: Record<Activity, Level> = { it: 'nhe', nhe: 'nhe', vua: 'vua', nhieu: 'nang' }

interface ChildRow {
  /** Áp dụng đến hết tuổi này. */
  upTo: number
  kcal: Record<Sex, Record<Level, number>>
  protein: Record<Sex, number>
  sodium: number
}

/** Bảng 6 (năng lượng), 8 (đạm), 46 (natri) của sách 2016. */
export const CHILD_NEEDS: ChildRow[] = [
  { upTo: 7, kcal: { nam: { nhe: 1360, vua: 1570, nang: 1770 }, nu: { nhe: 1270, vua: 1460, nang: 1650 } }, protein: { nam: 33, nu: 32 }, sodium: 1300 },
  { upTo: 9, kcal: { nam: { nhe: 1600, vua: 1820, nang: 2050 }, nu: { nhe: 1510, vua: 1730, nang: 1940 } }, protein: { nam: 40, nu: 40 }, sodium: 1600 },
  { upTo: 11, kcal: { nam: { nhe: 1880, vua: 2150, nang: 2400 }, nu: { nhe: 1740, vua: 1980, nang: 2220 } }, protein: { nam: 50, nu: 48 }, sodium: 1900 },
  { upTo: 14, kcal: { nam: { nhe: 2200, vua: 2500, nang: 2790 }, nu: { nhe: 2040, vua: 2310, nang: 2580 } }, protein: { nam: 65, nu: 60 }, sodium: 2000 },
  { upTo: 17, kcal: { nam: { nhe: 2500, vua: 2820, nang: 3140 }, nu: { nhe: 2110, vua: 2380, nang: 2650 } }, protein: { nam: 74, nu: 63 }, sodium: 2000 },
]
