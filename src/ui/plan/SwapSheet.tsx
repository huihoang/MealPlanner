import { useMemo, useState } from 'react'
import { swapOptions } from '../../domain/planner'
import type { MealSlot, PlanItem } from '../../domain/types'
import { portionText } from '../../domain/units'
import { PortionStepper } from '../common'
import { useModel } from '../model'
import { DishRow } from '../recipes/DishRow'
import { Sheet } from '../Sheet'
import { showToast } from '../toast'
import { DishPicker } from './DishPicker'

interface Props {
  date: string
  slot: MealSlot
  index: number
  onClose: () => void
}

/** Đổi món, đổi khẩu phần hoặc bỏ một món khỏi bữa. */
export function SwapSheet({ date, slot, index, onClose }: Props) {
  const model = useModel()
  const { app, catalog, profile, targets, staples, block } = model
  const [browsing, setBrowsing] = useState(false)
  const item = app.plan[date]?.[slot].items[index]
  const recipe = item && catalog.recipes.get(item.recipeId)

  // Chỉ tính một lần khi mở, để chỉnh khẩu phần không làm danh sách nhảy.
  const options = useMemo(
    () => (profile && targets && !block ? swapOptions({ profile, targets, catalog, fridge: app.fridge, staples, plan: app.plan, date, slot, index }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  if (!item || !recipe) return null

  function swap(next: PlanItem) {
    app.swapItem(date, slot, index, next)
    onClose()
  }

  function remove() {
    app.removeItem(date, slot, index)
    onClose()
    showToast({ text: `Đã bỏ ${recipe!.name}`, action: { label: 'Hoàn tác', run: () => app.addItem(date, slot, item!) } })
  }

  return (
    <Sheet
      title={`Đổi ${recipe.name}`}
      onClose={onClose}
      footer={browsing ? undefined : <button type="button" className="btn btn-danger" onClick={remove}>Bỏ món này</button>}
    >
      {browsing ? (
        <DishPicker model={model} slot={slot} like={recipe} onPick={(next) => swap({ recipeId: next.id, portion: 1 })} />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">Số phần</span>
            <PortionStepper recipe={recipe} portion={item.portion} onChange={(portion) => app.setPortion(date, slot, index, portion)} />
          </div>
          <div>
            <h3 className="font-semibold">Món thay được</h3>
            {options.length > 0 ? (
              <ul aria-label="Món thay được" className="divide-y divide-line">
                {options.map((option) => {
                  const other = catalog.recipes.get(option.recipeId)!
                  return (
                    <li key={option.recipeId}>
                      <button type="button" className="flex w-full items-center gap-3 rounded-control py-2.5 hover:bg-porcelain" onClick={() => swap(option)}>
                        <DishRow recipe={other} model={model} portion={option.portion}>
                          <span className="block text-sm text-ink-soft">{portionText(other, option.portion)}</span>
                        </DishRow>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="py-2 text-ink-soft">
                {profile && !block ? 'Không còn món nào vừa cùng loại vừa giữ cả ngày trong mức của bạn.' : 'App chỉ gợi ý khi đã có hồ sơ và tự lên được thực đơn cho bạn.'}
              </p>
            )}
            <button type="button" className="btn btn-soft mt-2 w-full" onClick={() => setBrowsing(true)}>Chọn trong tất cả món</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
