import { num } from './format'
import {
  ACTIVITY_FACTOR, ADDED_SUGAR_SHARE, ADULT_AGE, CHILD_LEVEL, CHILD_NEEDS, DIABETES_CARB_CAP, ENERGY_SHARE,
  FIBER_PER_1000_KCAL, GOUT_MEAT_CAP, MIN_AGE, MIN_PROTEIN_ENERGY, MUSCLE_SURPLUS, PROTEIN_PER_KG,
  PROTEIN_REFERENCE_BMI, SAT_FAT_SHARE_HIGH_LIPID, SENIOR_AGE, SENIOR_PROTEIN_PER_KG, SODIUM, SOURCES, WEIGHT_LOSS,
} from './rules'
import type { Goal, Profile } from './types'

export interface Range {
  min: number
  max: number
}

export interface TargetNote {
  key: string
  label: string
  value: string
  why: string
  source: string
}

export interface Targets {
  kcal: number
  protein: number
  carb: Range
  fat: Range
  fiber: number
  /** `hard`: thực đơn tự tạo không bao giờ vượt. `aim`: mức cố đạt, thấp hơn trần. */
  sodium: { max: number; aim?: number; hard: boolean }
  addedSugar: { max: number; hard: boolean }
  satFatMax: number | null
  carbCap: { day: number; meal: number } | null
  meatCap: number | null
  notes: TargetNote[]
}

export function ageOf(profile: Pick<Profile, 'birthYear'>, today: Date): number {
  return today.getFullYear() - profile.birthYear
}

export function bmiOf(profile: Pick<Profile, 'heightCm' | 'weightKg'>): number {
  return profile.weightKg / (profile.heightCm / 100) ** 2
}

const round10 = (value: number) => Math.round(value / 10) * 10

function maintenanceKcal(profile: Profile, today: Date): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * ageOf(profile, today) + (profile.sex === 'nam' ? 5 : -161)
  return base * ACTIVITY_FACTOR[profile.activity]
}

/** Mục tiêu nào không được chọn, và vì sao. */
export function goalBlocks(profile: Profile, today: Date): Partial<Record<Goal, string>> {
  if (ageOf(profile, today) < ADULT_AGE) {
    return {
      'giam-can': 'Dưới 18 tuổi không nên tự giảm cân. Hãy hỏi bác sĩ hoặc chuyên gia dinh dưỡng.',
      'tang-co': 'Dưới 18 tuổi, app tính theo nhu cầu phát triển và không cộng thêm calo để tăng cơ.',
    }
  }
  const bmi = bmiOf(profile)
  if (bmi < WEIGHT_LOSS.minBmi) {
    return { 'giam-can': `BMI của bạn là ${num(bmi)}, đang dưới mức bình thường (${num(WEIGHT_LOSS.minBmi)}).` }
  }
  const maintenance = maintenanceKcal(profile, today)
  const floor = WEIGHT_LOSS.floor[profile.sex]
  if (maintenance - floor < WEIGHT_LOSS.minGap) {
    return {
      'giam-can': `Bạn chỉ cần khoảng ${num(round10(maintenance), 0)} kcal mỗi ngày để giữ cân, trong khi ăn giảm cân không nên dưới ${num(floor, 0)} kcal. Muốn giảm cân, hãy tăng vận động hoặc hỏi bác sĩ.`,
    }
  }
  return {}
}

/** Lý do app không tự lên thực đơn cho hồ sơ này, hoặc `null` nếu được. */
export function autoPlanBlock(profile: Profile, today: Date): string | null {
  if (profile.specialCare) {
    return 'Tình trạng của bạn cần chế độ ăn riêng do bác sĩ chỉ định, nên app không tự lên thực đơn. Bạn vẫn dùng được danh sách món, tủ lạnh và đi chợ.'
  }
  const age = ageOf(profile, today)
  if (age < MIN_AGE) return 'App chưa hỗ trợ lên thực đơn cho trẻ dưới 6 tuổi.'
  if (age < ADULT_AGE && profile.conditions.length > 0) {
    return 'Người dưới 18 tuổi có bệnh cần bác sĩ lên chế độ ăn, nên app không tự lên thực đơn.'
  }
  return null
}

function energyAndProtein(profile: Profile, today: Date): { kcal: number; protein: number; why: string; proteinWhy: string; proteinSource: string; energySource: string } {
  const age = ageOf(profile, today)

  if (age < ADULT_AGE) {
    const row = CHILD_NEEDS.find((r) => age <= r.upTo)!
    return {
      kcal: row.kcal[profile.sex][CHILD_LEVEL[profile.activity]],
      protein: row.protein[profile.sex],
      why: `Mức khuyến nghị cho ${profile.sex === 'nam' ? 'nam' : 'nữ'} ${age} tuổi với mức vận động của bạn.`,
      proteinWhy: `Mức khuyến nghị cho lứa tuổi ${age}, đủ để phát triển.`,
      proteinSource: SOURCES.rda,
      energySource: SOURCES.rda,
    }
  }

  const goal: Goal = goalBlocks(profile, today)[profile.goal] ? 'giu-can' : profile.goal
  const maintenance = maintenanceKcal(profile, today)
  const senior = age >= SENIOR_AGE

  let raw = maintenance
  let why = `Mức giữ cân, tính từ tuổi, chiều cao, cân nặng và vận động.`
  if (goal === 'giam-can') {
    const deficit = senior ? WEIGHT_LOSS.seniorDeficit : WEIGHT_LOSS.deficit
    const floor = WEIGHT_LOSS.floor[profile.sex]
    raw = Math.max(maintenance - deficit, floor)
    why = `Mức giữ cân của bạn khoảng ${num(round10(maintenance), 0)} kcal, bớt đi ${num(round10(maintenance) - round10(raw), 0)} kcal để giảm cân từ từ. App không xuống dưới ${num(floor, 0)} kcal.`
  } else if (goal === 'tang-co') {
    raw = maintenance * MUSCLE_SURPLUS
    why = `Mức giữ cân khoảng ${num(round10(maintenance), 0)} kcal, thêm 10% để có năng lượng tăng cơ.`
  }
  const kcal = round10(raw)

  const heavy = bmiOf(profile) > PROTEIN_REFERENCE_BMI
  const referenceWeight = heavy ? PROTEIN_REFERENCE_BMI * (profile.heightCm / 100) ** 2 : profile.weightKg
  const perKg = senior ? Math.max(PROTEIN_PER_KG[goal], SENIOR_PROTEIN_PER_KG) : PROTEIN_PER_KG[goal]
  const byWeight = perKg * referenceWeight
  const byEnergy = (kcal * MIN_PROTEIN_ENERGY) / 4
  const protein = Math.round(Math.max(byWeight, byEnergy))
  const weightText = heavy ? `${num(referenceWeight, 0)} kg (cân nặng ở BMI 25)` : `${num(profile.weightKg)} kg`
  const proteinWhy =
    byWeight >= byEnergy ? `${num(perKg, 2)} g cho mỗi kg, tính trên ${weightText}.` : 'Ít nhất 15% năng lượng nên đến từ đạm.'
  const proteinSource =
    goal === 'tang-co' ? SOURCES.proteinGym : goal === 'giam-can' ? SOURCES.proteinLoss : senior ? SOURCES.proteinAge : SOURCES.rda

  return { kcal, protein, why, proteinWhy, proteinSource, energySource: goal === 'giam-can' ? `${SOURCES.mifflin}; ${SOURCES.obesity}` : SOURCES.mifflin }
}

export function computeTargets(profile: Profile, today: Date): Targets {
  const age = ageOf(profile, today)
  const child = age < ADULT_AGE
  const has = (condition: Profile['conditions'][number]) => profile.conditions.includes(condition)
  const diabetes = has('tieu-duong')
  const { kcal, protein, why, proteinWhy, proteinSource, energySource } = energyAndProtein(profile, today)

  const share = child ? ENERGY_SHARE.child : ENERGY_SHARE.adult
  const [carbLow, carbHigh] = diabetes ? ENERGY_SHARE.diabetes.carb : share.carb
  const [fatLow, fatHigh] = share.fat
  const carb = { min: Math.round((kcal * carbLow) / 4), max: Math.round((kcal * carbHigh) / 4) }
  const fat = { min: Math.round((kcal * fatLow) / 9), max: Math.round((kcal * fatHigh) / 9) }
  const fiber = Math.round((kcal / 1000) * FIBER_PER_1000_KCAL)

  const sodiumMax = child ? CHILD_NEEDS.find((r) => age <= r.upTo)!.sodium : SODIUM.max
  const sodium: Targets['sodium'] = has('huyet-ap')
    ? { max: sodiumMax, aim: SODIUM.hypertensionAim, hard: true }
    : { max: sodiumMax, hard: false }

  const addedSugar = {
    max: (kcal * (diabetes ? ADDED_SUGAR_SHARE.diabetes : ADDED_SUGAR_SHARE.normal)) / 4,
    hard: diabetes,
  }
  const carbDay = (kcal * DIABETES_CARB_CAP.dayShare) / 4
  const carbCap = diabetes ? { day: carbDay, meal: carbDay * DIABETES_CARB_CAP.mealShareOfDay } : null
  const satFatMax = has('mo-mau') ? (kcal * SAT_FAT_SHARE_HIGH_LIPID) / 9 : null
  const meatCap = has('gout') ? GOUT_MEAT_CAP : null

  const percent = (value: number) => `${Math.round(value * 100)}%`
  const notes: TargetNote[] = [
    { key: 'kcal', label: 'Năng lượng', value: `${num(kcal, 0)} kcal`, why, source: energySource },
    { key: 'protein', label: 'Đạm', value: `${num(protein, 0)} g`, why: proteinWhy, source: proteinSource },
    {
      key: 'carb', label: 'Tinh bột đường', value: `${num(carb.min, 0)}–${num(carb.max, 0)} g`,
      why: carbCap
        ? `${percent(carbLow)}–${percent(carbHigh)} năng lượng. App không để cả ngày vượt ${num(carbCap.day, 0)} g hay một bữa vượt ${num(carbCap.meal, 0)} g, để đường huyết bớt tăng vọt.`
        : `${percent(carbLow)}–${percent(carbHigh)} năng lượng.`,
      source: carbCap ? SOURCES.carbDiabetes : child ? SOURCES.rda : SOURCES.amdr,
    },
    {
      key: 'fat', label: 'Chất béo', value: `${num(fat.min, 0)}–${num(fat.max, 0)} g`,
      why: child
        ? `${percent(fatLow)}–${percent(fatHigh)} năng lượng, theo lứa tuổi.`
        : `${percent(fatLow)}–${percent(fatHigh)} năng lượng. Viện Dinh dưỡng Việt Nam khuyên không quá 25%.`,
      source: child ? SOURCES.rda : SOURCES.amdr,
    },
    { key: 'fiber', label: 'Chất xơ', value: `từ ${num(fiber, 0)} g`, why: 'Khoảng 14 g cho mỗi 1.000 kcal, từ rau, trái cây, đậu và ngũ cốc nguyên hạt.', source: SOURCES.fiber },
    {
      key: 'sodium', label: 'Muối (natri)', value: `dưới ${num(sodiumMax, 0)} mg`,
      why: sodium.aim
        ? `Bằng khoảng ${num(sodiumMax / 393)} g muối. App cố đưa về ${num(sodium.aim, 0)} mg và tự giảm mặn trong công thức.`
        : `Bằng khoảng ${num(sodiumMax / 393)} g muối, tính cả nước mắm và nước tương.`,
      source: sodium.aim ? `${SOURCES.sodium}; ${SOURCES.sodiumHigh}` : child ? SOURCES.rda : SOURCES.sodium,
    },
    {
      key: 'addedSugar', label: 'Đường thêm vào', value: `dưới ${num(addedSugar.max, 0)} g`,
      why: diabetes ? 'Dưới 5% năng lượng. App tự giảm đường trong công thức.' : 'Dưới 10% năng lượng, không tính đường có sẵn trong trái cây và sữa.',
      source: SOURCES.sugar,
    },
  ]
  if (satFatMax !== null) {
    notes.push({ key: 'satFat', label: 'Béo bão hoà', value: `dưới ${num(satFatMax, 0)} g`, why: 'Dưới 7% năng lượng, để hạ mỡ máu. Có nhiều trong mỡ, da, thịt ba chỉ, nước cốt dừa.', source: SOURCES.satFat })
  }
  if (meatCap !== null) {
    notes.push({ key: 'meat', label: 'Thịt, cá', value: `dưới ${num(meatCap, 0)} g`, why: 'Tránh nội tạng, hải sản có vỏ và cá nhiều purin. Đạm còn lại lấy từ trứng, sữa, đậu hũ.', source: SOURCES.gout })
  }

  return { kcal, protein, carb, fat, fiber, sodium, addedSugar, satFatMax, carbCap, meatCap, notes }
}
