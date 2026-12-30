import { useState } from 'react'
import { AISLE_LABEL } from '../../domain/shopping'
import { ALLERGEN_LABEL } from '../../domain/suitability'
import type { Aisle, Allergen, NutrientKey } from '../../domain/types'
import { useApp } from '../../store/store'
import { Checks, Choice, Field, FieldNote } from '../common'
import { Sheet } from '../Sheet'
import { readIngredientForm, type IngredientErrors, type IngredientForm } from './ingredientForm'

const AISLES = Object.entries(AISLE_LABEL) as [Aisle, string][]
const ALLERGENS = Object.entries(ALLERGEN_LABEL) as [Allergen, string][]
const UNKNOWN = { value: '' as const, label: 'Chưa rõ' }
const NUTRIENTS: [NutrientKey, string][] = [
  ['kcal', 'Năng lượng (kcal)'], ['protein', 'Đạm (g)'], ['carb', 'Tinh bột đường (g)'], ['sugar', 'Trong đó đường (g)'],
  ['fat', 'Chất béo (g)'], ['satFat', 'Béo bão hoà (g)'], ['fiber', 'Chất xơ (g)'], ['sodium', 'Natri (mg)'],
]

interface Props {
  initial: IngredientForm
  /** Có thì sửa nguyên liệu này, không thì tạo mới. */
  id?: string
  onClose: () => void
  onSaved: (id: string) => void
}

export function IngredientFormSheet({ initial, id, onClose, onSaved }: Props) {
  const saveIngredient = useApp((s) => s.saveIngredient)
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<IngredientErrors>({})
  const set = (change: Partial<IngredientForm>) => setForm({ ...form, ...change })

  function save() {
    const result = readIngredientForm(form)
    if ('errors' in result) setErrors(result.errors)
    else onSaved(saveIngredient({ ...result.ingredient, ...(id && { id }) }))
  }

  return (
    <Sheet
      title={id ? 'Sửa nguyên liệu' : 'Nguyên liệu mới'}
      onClose={onClose}
      guarded
      footer={<button type="button" className="btn btn-primary" onClick={save}>Lưu nguyên liệu</button>}
    >
      <div className="space-y-5">
        <Field label="Tên nguyên liệu" value={form.name} onChange={(name) => set({ name })} error={errors.name} />
        <Choice legend="Quầy" options={AISLES.map(([value, label]) => ({ value, label }))} value={form.aisle} onChange={(aisle) => set({ aisle })} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bán theo" value={form.sellLabel} onChange={(sellLabel) => set({ sellLabel })} placeholder="bó, gói 500g" />
          <Field label="Nặng" value={form.sellGrams} onChange={(sellGrams) => set({ sellGrams })} numeric suffix="g" />
          {errors.sell && <div className="col-span-2 -mt-2"><FieldNote error={errors.sell} /></div>}
        </div>
        <Field label="Giá mỗi đơn vị bán" value={form.price} onChange={(price) => set({ price })} error={errors.price} numeric suffix="đ" />

        <div className="border-t border-line pt-4">
          <h3 className="font-semibold">Để app xét được món có hợp với bạn không</h3>
          <p className="text-sm text-ink-soft">Bỏ trống được. Khi còn thiếu, app không tự chọn món có nguyên liệu này vào thực đơn.</p>
        </div>
        <Choice
          legend="Có nguồn gốc động vật?" value={form.animal} onChange={(animal) => set({ animal })}
          options={[UNKNOWN, { value: 'co', label: 'Có' }, { value: 'khong', label: 'Không' }]}
        />
        <Choice
          legend="Thuộc nhóm hay gây dị ứng?" value={form.allergenMode} onChange={(allergenMode) => set({ allergenMode })}
          options={[UNKNOWN, { value: 'co', label: 'Có' }, { value: 'khong', label: 'Không' }]}
        />
        {form.allergenMode === 'co' && (
          <Checks legend="Nhóm nào?" options={ALLERGENS.map(([value, label]) => ({ value, label }))} values={form.allergens} onChange={(allergens) => set({ allergens })} error={errors.allergens} />
        )}
        <Choice
          legend="Purin (người gout cần biết)" value={form.purine} onChange={(purine) => set({ purine })}
          options={[UNKNOWN, { value: 'thap', label: 'Thấp' }, { value: 'vua', label: 'Vừa' }, { value: 'cao', label: 'Cao' }]}
        />
        <fieldset>
          <legend className="text-[15px] font-semibold">Dinh dưỡng trong 100g</legend>
          <p className="mb-2 text-sm text-ink-soft">Chép từ nhãn trên bao bì. Cần đủ 8 số thì app mới tính được.</p>
          <div className="grid grid-cols-2 gap-3">
            {NUTRIENTS.map(([key, label]) => (
              <Field key={key} label={label} value={form.nutrition[key]} onChange={(value) => set({ nutrition: { ...form.nutrition, [key]: value } })} numeric />
            ))}
          </div>
          <FieldNote error={errors.nutrition} />
        </fieldset>
      </div>
    </Sheet>
  )
}
