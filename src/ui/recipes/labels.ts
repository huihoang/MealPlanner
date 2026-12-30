import type { MealSlot, Role } from '../../domain/types'

export const ROLE_LABEL: Record<Role, string> = {
  'du-bua': 'Món đủ bữa', man: 'Món mặn', 'rau-canh': 'Rau và canh', 'tinh-bot': 'Cơm, bún, khoai', phu: 'Bữa phụ',
}
export const ROLES = Object.keys(ROLE_LABEL) as Role[]
/** Tên bữa trong câu: "bữa sáng", "bữa phụ". */
export const MEAL_NAME: Record<MealSlot, string> = { sang: 'bữa sáng', trua: 'bữa trưa', toi: 'bữa tối', phu: 'bữa phụ' }
