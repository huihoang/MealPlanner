import { useState } from 'react'
import { money, num, parseNumber } from '../domain/format'
import type { Ingredient } from '../domain/types'
import { unitOptions } from '../domain/units'
import { INGREDIENTS } from '../data/ingredients'
import { useApp } from '../store/store'
import { Field, Note, NutritionTable } from './common'
import { ingredientToForm } from './recipes/ingredientForm'
import { IngredientFormSheet } from './recipes/IngredientFormSheet'
import { Sheet } from './Sheet'
import { showToast } from './toast'

interface Props {
  ingredient: Ingredient
  onClose: () => void
  /** Mở từ tủ lạnh thì cho sửa cả lượng đang có. */
  withStock?: boolean
}

/** Xem nguồn số liệu, sửa giá, và sửa lượng đang có trong tủ. */
export function IngredientSheet({ ingredient, onClose, withStock }: Props) {
  const { fridge, setFridge, removeFridge, setPrice, prices, deleteIngredient, restoreIngredient } = useApp()
  const { name, sell, nutrition, source, custom, deleted } = ingredient
  const units = unitOptions(ingredient)
  const stock = fridge[ingredient.id]?.grams ?? null
  const [unit, setUnit] = useState((stock === null ? units[1] : units.find((u) => u.label !== 'g' && stock >= u.grams)) ?? units[0]!)
  const [count, setCount] = useState(stock === null ? '' : num(stock / unit.grams, 2))
  const [price, setPriceText] = useState(num(sell.price, 0))
  const [errors, setErrors] = useState<{ count?: string; price?: string }>({})
  const [step, setStep] = useState<'xem' | 'sua' | 'xoa'>('xem')

  if (step === 'sua') return <IngredientFormSheet initial={ingredientToForm(ingredient)} id={ingredient.id} onClose={() => setStep('xem')} onSaved={onClose} />
  if (step === 'xoa') {
    const remove = () => {
      const undo = deleteIngredient(ingredient.id)
      onClose()
      showToast({ text: `Đã xoá ${name}`, action: { label: 'Hoàn tác', run: undo } })
    }
    return (
      <Sheet
        key="xoa" title={`Xoá ${name}?`} onClose={() => setStep('xem')}
        footer={
          <>
            <button type="button" className="btn btn-soft" onClick={() => setStep('xem')}>Để lại</button>
            <button type="button" className="btn btn-danger" onClick={remove}>Xoá nguyên liệu</button>
          </>
        }
      >
        <p>{name} biến mất khỏi tủ lạnh và khỏi ô tìm nguyên liệu. Món đang dùng nó vẫn giữ nguyên.</p>
      </Sheet>
    )
  }

  function save() {
    const amount = parseNumber(count)
    const newPrice = parseNumber(price)
    const found = {
      ...(withStock && count.trim() !== '' && amount === null && { count: 'Nhập số, ví dụ 2 hoặc 1,5. Bỏ trống nếu không rõ.' }),
      ...(newPrice === null && { price: 'Nhập giá bằng số, ví dụ 12.000.' }),
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return
    if (withStock) setFridge(ingredient.id, amount === null ? null : amount * unit.grams)
    if (newPrice !== sell.price) setPrice(ingredient.id, newPrice)
    onClose()
  }

  const estimate = INGREDIENTS.find((i) => i.id === ingredient.id)?.sell.price
  return (
    <Sheet
      title={name}
      onClose={onClose}
      footer={
        <>
          {withStock && (
            <button type="button" className="btn btn-danger" onClick={() => { removeFridge(ingredient.id); onClose() }}>
              Hết rồi
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={save}>Lưu</button>
        </>
      }
    >
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save() }}>
        {withStock && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field label="Đang có" value={count} onChange={setCount} error={errors.count} numeric placeholder="Bỏ trống nếu không rõ" />
            </div>
            {units.length > 1 ? (
              <select
                aria-label="Đơn vị" className={`input w-auto ${errors.count ? 'mb-6' : ''}`} value={unit.label}
                onChange={(e) => setUnit(units.find((u) => u.label === e.target.value)!)}
              >
                {units.map((u) => <option key={u.label}>{u.label}</option>)}
              </select>
            ) : (
              <span className="pb-2.5">g</span>
            )}
          </div>
        )}
        <div>
          <Field label="Giá" value={price} onChange={setPriceText} error={errors.price} numeric suffix={`đ / ${sell.label}`} hint="Giá có sẵn là ước lượng, bạn sửa theo nơi hay mua." />
          {prices[ingredient.id] !== undefined && estimate !== undefined && (
            <button type="button" className="btn btn-quiet btn-small -ml-3" onClick={() => { setPrice(ingredient.id, null); onClose() }}>
              Dùng lại giá ước lượng
            </button>
          )}
          {prices[ingredient.id] !== undefined && estimate !== undefined && <p className="text-sm text-ink-soft">Giá ước lượng: {money(estimate)}</p>}
        </div>
        <button type="submit" hidden />
      </form>

      <h3 className="mt-6 mb-1 font-semibold">Trong 100g phần ăn được</h3>
      {nutrition ? (
        <>
          <NutritionTable values={nutrition} />
          <p className="mt-2 text-sm text-ink-soft">Nguồn: {source}</p>
        </>
      ) : (
        <Note tone="notice">Chưa có số liệu dinh dưỡng, nên app không tự chọn món có {name}.</Note>
      )}
      {custom && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-soft btn-small" onClick={() => setStep('sua')}>Sửa nguyên liệu</button>
          {deleted ? (
            <button type="button" className="btn btn-soft btn-small" onClick={() => { restoreIngredient(ingredient.id); onClose() }}>Đưa trở lại</button>
          ) : (
            <button type="button" className="btn btn-danger btn-small" onClick={() => setStep('xoa')}>Xoá nguyên liệu</button>
          )}
          {deleted && <p className="w-full text-sm text-ink-soft">Bạn đã xoá nguyên liệu này khỏi danh sách.</p>}
        </div>
      )}
    </Sheet>
  )
}
