import { useRef, useState } from 'react'
import { SLOT_LABEL } from '../../domain/day'
import { ALL_SLOTS, type Recipe } from '../../domain/types'
import { unitOptions } from '../../domain/units'
import { useApp } from '../../store/store'
import { Checks, Choice, Field, FieldNote, Note } from '../common'
import { useDraft } from '../draft'
import { CloseIcon } from '../icons'
import { IngredientPicker } from '../IngredientPicker'
import { useModel } from '../model'
import { Page } from '../Page'
import { returnTo } from '../router'
import { emptyIngredientForm } from './ingredientForm'
import { IngredientFormSheet } from './IngredientFormSheet'
import { ROLE_LABEL, ROLES } from './labels'
import { emptyRecipeForm, readRecipeForm, recipeToForm, type RecipeErrors, type RecipeForm, type RecipeFormItem } from './recipeForm'

/** Thêm món mới, hoặc sửa một món (món có sẵn cũng sửa được và khôi phục được). */
export function RecipeFormPage({ recipe }: { recipe?: Recipe }) {
  const { catalog } = useModel()
  const saveRecipe = useApp((s) => s.saveRecipe)
  const { form, change, resumed, clear } = useDraft(`mon:${recipe?.id ?? 'moi'}`, () => (recipe ? recipeToForm(recipe) : emptyRecipeForm()))
  const [errors, setErrors] = useState<RecipeErrors>({})
  const [creating, setCreating] = useState<string | null>(null)
  const element = useRef<HTMLFormElement>(null)
  const set = (part: Partial<RecipeForm>) => change((f) => ({ ...f, ...part }))
  const setItem = (index: number, part: Partial<RecipeFormItem>) =>
    change((f) => ({ ...f, items: f.items.map((item, i) => (i === index ? { ...item, ...part } : item)) }))
  const addIngredient = (id: string) => change((f) => ({ ...f, items: [...f.items, { id, count: '', unit: 'g' }] }))

  function submit() {
    const result = readRecipeForm(form, (id) => catalog.ingredients.get(id))
    if ('errors' in result) {
      setErrors(result.errors)
      requestAnimationFrame(() => element.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus())
      return
    }
    const id = saveRecipe({ ...result.recipe, ...(recipe && { id: recipe.id }) })
    clear()
    returnTo(`mon-an/${id}`)
  }

  return (
    <Page title={recipe ? 'Sửa món' : 'Thêm món của bạn'} backTo="mon-an">
      <form ref={element} noValidate className="max-w-xl space-y-6" onSubmit={(e) => { e.preventDefault(); submit() }}>
        {resumed && (
          <Note>
            <p>Món này bạn {recipe ? 'sửa' : 'viết'} dở, chưa lưu.</p>
            <button type="button" className="btn btn-small bg-white text-cobalt" onClick={() => { clear(); setErrors({}) }}>{recipe ? 'Bỏ phần sửa dở' : 'Viết lại từ đầu'}</button>
          </Note>
        )}
        <Field label="Tên món" value={form.name} onChange={(name) => set({ name })} error={errors.name} />
        <Choice legend="Loại món" options={ROLES.map((value) => ({ value, label: ROLE_LABEL[value] }))} value={form.role} onChange={(role) => set({ role })} />
        <Checks legend="Hợp bữa nào" options={ALL_SLOTS.map((value) => ({ value, label: SLOT_LABEL[value] }))} values={form.slots} onChange={(slots) => set({ slots })} error={errors.slots} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Thời gian nấu" value={form.minutes} onChange={(minutes) => set({ minutes })} error={errors.minutes} numeric suffix="phút" />
          <Field label="Một phần gọi là" value={form.serving} onChange={(serving) => set({ serving })} error={errors.serving} placeholder="bát, đĩa, tô" />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-[15px] font-semibold">Nguyên liệu cho một phần</legend>
          {form.items.map((item, i) => {
            const ingredient = catalog.ingredients.get(item.id)
            const name = ingredient?.name ?? 'Nguyên liệu đã xoá'
            return (
              <div key={item.id} className="card grid grid-cols-[1fr_auto_44px] items-center gap-x-2 gap-y-1 py-2 pr-1 pl-3 sm:grid-cols-[1fr_auto_auto_44px]">
                <span className="col-span-2 sm:col-span-1">{name}</span>
                <button type="button" className="btn btn-quiet w-11 px-0 sm:order-last" aria-label={`Bỏ ${name}`} onClick={() => set({ items: form.items.filter((_, j) => j !== i) })}>
                  <CloseIcon />
                </button>
                <input
                  className="input sm:w-20" inputMode="decimal" autoComplete="off" aria-label={`Lượng ${name}`} value={item.count}
                  aria-invalid={errors.items?.includes(name) ? true : undefined} onChange={(e) => setItem(i, { count: e.target.value })}
                />
                <select className="input w-auto max-sm:col-span-2 max-sm:mr-2" aria-label={`Đơn vị của ${name}`} value={item.unit} onChange={(e) => setItem(i, { unit: e.target.value })}>
                  {(ingredient ? unitOptions(ingredient) : [{ label: 'g' }]).map(({ label }) => <option key={label}>{label}</option>)}
                </select>
              </div>
            )
          })}
          <IngredientPicker label="Thêm nguyên liệu" catalog={catalog} exclude={new Set(form.items.map((i) => i.id))} onPick={addIngredient} onCreate={setCreating} />
          <FieldNote error={errors.items} hint="Gram tính phần ăn được, đã bỏ vỏ và xương." />
        </fieldset>

        <Field label="Cách nấu" value={form.steps} onChange={(steps) => set({ steps })} error={errors.steps} hint="Mỗi bước một dòng." multiline />
        <button type="submit" className="btn btn-primary">Lưu món</button>
      </form>
      {creating !== null && (
        <IngredientFormSheet
          initial={emptyIngredientForm(creating)} onClose={() => setCreating(null)}
          onSaved={(id) => {
            addIngredient(id)
            setCreating(null)
          }}
        />
      )}
    </Page>
  )
}
