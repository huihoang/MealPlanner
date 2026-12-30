import { useRef, useState } from 'react'
import { UNKNOWN_INGREDIENT } from '../../domain/nutrition'
import { ALLERGEN_LABEL } from '../../domain/suitability'
import type { Activity, Allergen, Condition, Goal, Profile } from '../../domain/types'
import { Checks, Choice, Field, FieldNote, Note, Toggle } from '../common'
import { useDraft } from '../draft'
import { CloseIcon } from '../icons'
import { IngredientPicker } from '../IngredientPicker'
import { useModel } from '../model'
import { blockedGoals, emptyProfileForm, profileToForm, readProfileForm, type ProfileErrors, type ProfileForm } from './form'
import { CONDITION_LABEL, GOAL_LABEL } from './labels'

const ACTIVITIES: { value: Activity; label: string; detail: string }[] = [
  { value: 'it', label: 'Ít', detail: 'Ngồi nhiều, hầu như không tập' },
  { value: 'nhe', label: 'Nhẹ', detail: 'Tập 1–3 buổi mỗi tuần' },
  { value: 'vua', label: 'Vừa', detail: 'Tập 3–5 buổi mỗi tuần' },
  { value: 'nhieu', label: 'Nhiều', detail: 'Tập 6–7 buổi mỗi tuần, hoặc làm việc tay chân nặng' },
]
const CONDITIONS = Object.entries(CONDITION_LABEL) as [Condition, string][]
const GOALS = Object.entries(GOAL_LABEL) as [Goal, string][]
const ALLERGENS = Object.entries(ALLERGEN_LABEL) as [Allergen, string][]
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Tên bản gõ dở của form này. */
export const PROFILE_DRAFT = 'ho-so'

interface Props {
  profile: Profile | null
  onSave: (profile: Profile) => void
  onCancel?: () => void
}

export function ProfileFormView({ profile, onSave, onCancel }: Props) {
  const { catalog } = useModel()
  const { form, change, resumed, clear } = useDraft(PROFILE_DRAFT, () => (profile ? profileToForm(profile) : emptyProfileForm()))
  const [errors, setErrors] = useState<ProfileErrors>({})
  const element = useRef<HTMLFormElement>(null)
  const set = (part: Partial<ProfileForm>) => change((f) => ({ ...f, ...part }))

  const blocks = blockedGoals(form, new Date())
  const goal = blocks[form.goal] ? 'giu-can' : form.goal

  function submit() {
    const result = readProfileForm(form, new Date())
    if ('profile' in result) {
      clear()
      return onSave(result.profile)
    }
    setErrors(result.errors)
    // Chờ lỗi hiện ra rồi đưa con trỏ về ô sai đầu tiên.
    requestAnimationFrame(() => element.current?.querySelector<HTMLElement>('[aria-invalid], fieldset[aria-describedby] input')?.focus())
  }

  return (
    <form ref={element} noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); submit() }}>
      {resumed && <Note>Phần này bạn điền dở, chưa lưu.</Note>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
        <Field label="Năm sinh" value={form.birthYear} onChange={(birthYear) => set({ birthYear })} error={errors.birthYear} numeric placeholder="1990" />
        <Choice
          legend="Giới tính" value={form.sex} onChange={(sex) => set({ sex })} error={errors.sex}
          options={[{ value: 'nam', label: 'Nam' }, { value: 'nu', label: 'Nữ' }]}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Chiều cao" value={form.heightCm} onChange={(heightCm) => set({ heightCm })} error={errors.heightCm} numeric suffix="cm" />
        <Field label="Cân nặng" value={form.weightKg} onChange={(weightKg) => set({ weightKg })} error={errors.weightKg} numeric suffix="kg" />
      </div>
      <Choice legend="Mức vận động" options={ACTIVITIES} value={form.activity} onChange={(activity) => set({ activity })} error={errors.activity} stacked />
      <Checks legend="Bệnh đang có" options={CONDITIONS.map(([value, label]) => ({ value, label }))} values={form.conditions} onChange={(conditions) => set({ conditions })} />
      <Toggle
        label="Tôi có bệnh thận, đang mang thai, cho con bú, hoặc đang theo chế độ ăn bác sĩ chỉ định"
        checked={form.specialCare} onChange={(specialCare) => set({ specialCare })}
      />
      <div>
        <Choice legend="Mục tiêu" options={GOALS.map(([value, label]) => ({ value, label, disabled: blocks[value] !== undefined }))} value={goal} onChange={(next) => set({ goal: next })} />
        {GOALS.map(([value, label]) => blocks[value] && <FieldNote key={value} hint={`${label}: ${blocks[value]}`} />)}
      </div>
      <Choice
        legend="Chế độ ăn" value={form.vegan ? 'vegan' : 'thuong'} onChange={(diet) => set({ vegan: diet === 'vegan' })}
        options={[{ value: 'thuong', label: 'Ăn thường' }, { value: 'vegan', label: 'Thuần chay (vegan)' }]}
      />
      <Checks
        legend="Nhóm cần tránh vì dị ứng" options={ALLERGENS.map(([value, label]) => ({ value, label: capital(label) }))}
        values={form.avoidAllergens} onChange={(avoidAllergens) => set({ avoidAllergens })}
        hint="Hạt cây không gồm dừa, lúa mì không gồm yến mạch. Cần tránh thì thêm ở ô bên dưới."
      />
      <div className="space-y-2">
        <IngredientPicker
          label="Nguyên liệu khác cần tránh" placeholder="Ví dụ: cà tím" catalog={catalog} exclude={new Set(form.avoidIngredients)}
          onPick={(id) => set({ avoidIngredients: [...form.avoidIngredients, id] })}
        />
        {form.avoidIngredients.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {form.avoidIngredients.map((id) => {
              const name = catalog.ingredients.get(id)?.name ?? UNKNOWN_INGREDIENT
              return (
                <li key={id}>
                  <button type="button" className="btn btn-soft btn-small" aria-label={`Bỏ ${name}`} onClick={() => set({ avoidIngredients: form.avoidIngredients.filter((x) => x !== id) })}>
                    {name} <CloseIcon size={16} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <Toggle
        label="Cho app tự thêm bữa phụ" hint="Trái cây, sữa, các loại hạt, khi ba bữa chính chưa đủ năng lượng hoặc đạm."
        checked={form.snacks} onChange={(snacks) => set({ snacks })}
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary">Lưu hồ sơ</button>
        {onCancel && <button type="button" className="btn btn-quiet" onClick={() => { clear(); onCancel() }}>Huỷ</button>}
      </div>
    </form>
  )
}
