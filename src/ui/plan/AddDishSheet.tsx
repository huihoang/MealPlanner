import type { MealSlot } from '../../domain/types'
import { useModel } from '../model'
import { MEAL_NAME } from '../recipes/labels'
import { Sheet } from '../Sheet'
import { DishPicker } from './DishPicker'

export function AddDishSheet({ date, slot, onClose }: { date: string; slot: MealSlot; onClose: () => void }) {
  const model = useModel()
  return (
    <Sheet title={`Thêm món vào ${MEAL_NAME[slot]}`} onClose={onClose}>
      <DishPicker
        model={model} slot={slot}
        onPick={(recipe) => {
          model.app.addItem(date, slot, { recipeId: recipe.id, portion: 1 })
          onClose()
        }}
      />
    </Sheet>
  )
}
