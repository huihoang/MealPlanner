import type { MealSlot, Recipe, Role } from '../../domain/types'

export const LUNCH_DINNER: MealSlot[] = ['trua', 'toi']
export const ALL_DAY: MealSlot[] = ['sang', 'trua', 'toi']

/** Khai báo món gọn: định lượng là gram phần ăn được, cho 1 phần. */
export function define(role: Role, slots: MealSlot[], serving?: string) {
  return (
    id: string,
    name: string,
    minutes: number,
    items: Record<string, number>,
    steps: string[],
    override: { slots?: MealSlot[]; serving?: string; rare?: boolean } = {},
  ): Recipe => ({
    id, name, role, slots, minutes, steps,
    items: Object.entries(items).map(([ingredientId, g]) => ({ id: ingredientId, g })),
    ...(serving && { serving }),
    ...override,
  })
}
