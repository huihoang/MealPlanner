import { useState } from 'react'
import { dateRange, dayLabel, shortDate } from '../../domain/dates'
import { SLOT_LABEL } from '../../domain/day'
import { isSuitable, type Suitability } from '../../domain/suitability'
import { ALL_SLOTS, type MealSlot, type Recipe } from '../../domain/types'
import { portionText } from '../../domain/units'
import { Choice, FitNotes, Note } from '../common'
import { useModel } from '../model'
import { Sheet } from '../Sheet'
import { showToast } from '../toast'
import { MEAL_NAME } from './labels'

interface Props {
  recipe: Recipe
  portion: number
  fit: Suitability
  onClose: () => void
}

export function AddToPlanSheet({ recipe, portion, fit, onClose }: Props) {
  const { app, today } = useModel()
  const [date, setDate] = useState(today)
  const [slot, setSlot] = useState<MealSlot>(recipe.slots[0]!)
  const cooked = app.plan[date]?.[slot].cooked !== undefined

  return (
    <Sheet
      title="Thêm vào thực đơn"
      onClose={onClose}
      footer={
        <button
          type="button" className="btn btn-primary" disabled={cooked}
          onClick={() => {
            app.addItem(date, slot, { recipeId: recipe.id, portion })
            onClose()
            showToast({ text: `Đã thêm vào ${MEAL_NAME[slot]} ${shortDate(date)}` })
          }}
        >
          {isSuitable(fit) ? 'Thêm món' : 'Vẫn thêm món'}
        </button>
      }
    >
      <div className="space-y-5">
        <p>
          <span className="font-semibold">{recipe.name}</span>, {portionText(recipe, portion)}
        </p>
        {!isSuitable(fit) && <FitNotes fit={fit} />}
        <Choice
          legend="Ngày" value={date} onChange={setDate}
          options={dateRange(today, 7).map((value) => ({ value, label: `${value === today ? 'Hôm nay' : dayLabel(value)}, ${shortDate(value)}` }))}
        />
        <Choice legend="Bữa" value={slot} onChange={setSlot} options={ALL_SLOTS.map((value) => ({ value, label: SLOT_LABEL[value] }))} />
        {cooked && <Note tone="notice">Bữa này đã đánh dấu nấu. Bỏ dấu ở Thực đơn rồi mới thêm món được.</Note>}
      </div>
    </Sheet>
  )
}
