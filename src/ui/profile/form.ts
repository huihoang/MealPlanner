import { num, parseNumber } from '../../domain/format'
import { goalBlocks } from '../../domain/targets'
import type { Activity, Goal, Profile, Sex } from '../../domain/types'

/** Ô số giữ nguyên chữ người dùng gõ, chỉ đổi thành số khi đọc. */
export type ProfileForm = Omit<Profile, 'birthYear' | 'heightCm' | 'weightKg' | 'sex' | 'activity'> & {
  birthYear: string
  heightCm: string
  weightKg: string
  sex: Sex | ''
  activity: Activity | ''
}

export type ProfileErrors = Partial<Record<'birthYear' | 'sex' | 'heightCm' | 'weightKg' | 'activity', string>>

const HEIGHT = { min: 80, max: 230 }
const WEIGHT = { min: 10, max: 300 }
const OLDEST = 110

export function emptyProfileForm(): ProfileForm {
  return {
    birthYear: '', sex: '', heightCm: '', weightKg: '', activity: '', conditions: [], goal: 'giu-can', vegan: false,
    avoidAllergens: [], avoidIngredients: [], specialCare: false, snacks: true,
  }
}

const asText = (value: number) => num(value, 2).replaceAll('.', '')

export function profileToForm(profile: Profile): ProfileForm {
  return { ...profile, birthYear: String(profile.birthYear), heightCm: asText(profile.heightCm), weightKg: asText(profile.weightKg) }
}

/** Các số đo đã đọc được, thiếu cái nào thì `null`. */
function readNumbers(form: ProfileForm, today: Date) {
  const year = today.getFullYear()
  const birthYear = /^\d{4}$/.test(form.birthYear.trim()) ? Number(form.birthYear) : null
  const height = parseNumber(form.heightCm)
  const weight = parseNumber(form.weightKg)
  return {
    birthYear: birthYear !== null && birthYear >= year - OLDEST && birthYear < year ? birthYear : null,
    height,
    heightCm: height !== null && height >= HEIGHT.min && height <= HEIGHT.max ? height : null,
    weightKg: weight !== null && weight >= WEIGHT.min && weight <= WEIGHT.max ? weight : null,
  }
}

/** Mục tiêu không được chọn với số đo đang nhập. Chưa nhập đủ thì chưa chặn gì. */
export function blockedGoals(form: ProfileForm, today: Date): Partial<Record<Goal, string>> {
  const { birthYear, heightCm, weightKg } = readNumbers(form, today)
  if (birthYear === null || heightCm === null || weightKg === null || !form.sex || !form.activity) return {}
  return goalBlocks({ ...form, birthYear, heightCm, weightKg, sex: form.sex, activity: form.activity }, today)
}

export function readProfileForm(form: ProfileForm, today: Date): { profile: Profile } | { errors: ProfileErrors } {
  const { birthYear, height, heightCm, weightKg } = readNumbers(form, today)
  const errors: ProfileErrors = {}
  if (birthYear === null) errors.birthYear = 'Nhập đủ 4 số của năm sinh, ví dụ 1990.'
  if (!form.sex) errors.sex = 'Chọn giới tính để tính năng lượng.'
  if (heightCm === null) {
    errors.heightCm =
      height !== null && height > 0.8 && height < 2.5
        ? `Nhập theo cm, ví dụ ${num(height * 100, 0)}.`
        : `Nhập chiều cao từ ${HEIGHT.min} đến ${HEIGHT.max} cm.`
  }
  if (weightKg === null) errors.weightKg = `Nhập cân nặng từ ${WEIGHT.min} đến ${WEIGHT.max} kg.`
  if (!form.activity) errors.activity = 'Chọn mức gần đúng nhất với bạn.'
  if (birthYear === null || heightCm === null || weightKg === null || !form.sex || !form.activity) return { errors }

  const profile: Profile = { ...form, birthYear, heightCm, weightKg, sex: form.sex, activity: form.activity }
  return { profile: { ...profile, goal: goalBlocks(profile, today)[profile.goal] ? 'giu-can' : profile.goal } }
}
