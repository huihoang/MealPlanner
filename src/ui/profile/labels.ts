import type { Condition, Goal } from '../../domain/types'

export const CONDITION_LABEL: Record<Condition, string> = {
  'tieu-duong': 'Tiểu đường type 2', 'huyet-ap': 'Cao huyết áp', gout: 'Gout', 'mo-mau': 'Mỡ máu cao',
}
export const GOAL_LABEL: Record<Goal, string> = { 'giu-can': 'Giữ cân', 'giam-can': 'Giảm cân', 'tang-co': 'Tập gym tăng cơ' }
