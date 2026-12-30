import { useMemo, useState } from 'react'
import { AISLE_LABEL } from '../../domain/shopping'
import { suggestRecipes, type Suggestion } from '../../domain/suggest'
import type { Aisle, Ingredient } from '../../domain/types'
import { stockText } from '../../domain/units'
import { Toggle } from '../common'
import { CloseIcon, PlusIcon } from '../icons'
import { IngredientPicker } from '../IngredientPicker'
import { IngredientSheet } from '../IngredientSheet'
import { useModel, type Model } from '../model'
import { Page } from '../Page'
import { DishRow } from '../recipes/DishRow'
import { emptyIngredientForm } from '../recipes/ingredientForm'
import { IngredientFormSheet } from '../recipes/IngredientFormSheet'
import { href } from '../router'
import { Sheet } from '../Sheet'

const AISLES = Object.entries(AISLE_LABEL) as [Aisle, string][]
/** Gợi ý nhanh khi tủ còn trống. */
const COMMON = ['trung-ga', 'thit-heo-nac', 'uc-ga', 'dau-hu', 'ca-chua', 'rau-muong', 'ca-rot', 'gao-te']

export function FridgePage() {
  const model = useModel()
  const { app, catalog, staples } = model
  const { fridge, setFridge } = app
  const [sheet, setSheet] = useState<Ingredient | 'gia-vi' | null>(null)
  const [creating, setCreating] = useState<string | null>(null)

  const stocked = Object.keys(fridge).flatMap((id) => catalog.ingredients.get(id) ?? [])
  const add = (id: string) => setFridge(id, null)

  return (
    <Page title="Tủ lạnh">
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <IngredientPicker
            label="Thêm nguyên liệu đang có" placeholder="Gõ tên rồi Enter, ví dụ: trứng" catalog={catalog}
            exclude={new Set(Object.keys(fridge))} onPick={add} onCreate={setCreating}
          />
          {stocked.length === 0 ? (
            <div>
              <p className="mb-2 text-ink-soft">Tủ đang trống. Bấm nhanh những thứ hay có:</p>
              <ul className="flex flex-wrap gap-2">
                {COMMON.map((id) => (
                  <li key={id}>
                    <button type="button" className="btn btn-soft btn-small" onClick={() => add(id)}>
                      <PlusIcon size={16} /> {catalog.ingredients.get(id)!.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="card divide-y divide-line">
              {AISLES.map(([aisle, label]) => {
                const items = stocked.filter((i) => i.aisle === aisle).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
                if (items.length === 0) return null
                return (
                  <section key={aisle} className="px-4 py-3">
                    <h2 className="mb-1.5 text-sm font-semibold text-ink-soft">{label}</h2>
                    <ul className="flex flex-wrap gap-2">
                      {items.map((ingredient) => {
                        const amount = stockText(ingredient, fridge[ingredient.id]!.grams)
                        const known = fridge[ingredient.id]!.grams !== null
                        return (
                          <li key={ingredient.id}>
                            <button type="button" aria-label={`${ingredient.name}, ${amount}`} className="btn btn-soft btn-small font-normal text-ink" onClick={() => setSheet(ingredient)}>
                              {ingredient.name}
                              {known && <span className="font-semibold">{amount}</span>}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )
              })}
              <p className="px-4 py-2.5 text-sm text-ink-soft">Bấm vào từng thứ để ghi lượng hoặc bỏ ra. Không ghi lượng thì app coi là còn đủ.</p>
            </div>
          )}
          <button type="button" className="btn btn-quiet btn-small -ml-3" onClick={() => setSheet('gia-vi')}>
            Gia vị luôn có ({staples.size})
          </button>
        </div>
        <Suggestions model={model} empty={stocked.length === 0} />
      </div>

      {sheet === 'gia-vi' && <StaplesSheet model={model} onClose={() => setSheet(null)} />}
      {sheet !== null && typeof sheet === 'object' && <IngredientSheet ingredient={sheet} withStock onClose={() => setSheet(null)} />}
      {creating !== null && (
        <IngredientFormSheet
          initial={emptyIngredientForm(creating)} onClose={() => setCreating(null)}
          onSaved={(id) => {
            add(id)
            setCreating(null)
          }}
        />
      )}
    </Page>
  )
}

function Suggestions({ model, empty }: { model: Model; empty: boolean }) {
  const { app: { fridge }, catalog, profile, targets, staples } = model
  const [showAll, setShowAll] = useState(false)
  const { ready, almost } = useMemo(
    () => suggestRecipes({ catalog, fridge, staples, profile, targets, showAll }),
    [catalog, fridge, staples, profile, targets, showAll],
  )
  if (empty) return <p className="text-ink-soft">Thêm vài thứ đang có, app sẽ tìm món nấu được ngay ở đây.</p>
  return (
    <div className="space-y-5">
      {profile && <Toggle label="Hiện cả món không hợp với tôi" checked={showAll} onChange={setShowAll} />}
      {ready.length + almost.length === 0 && <p className="text-ink-soft">Chưa ghép được món nào. Thêm vài nguyên liệu nữa thử xem.</p>}
      <SuggestionList title="Đủ nguyên liệu" list={ready} model={model} />
      <SuggestionList title="Thiếu 1–2 thứ" list={almost} model={model} />
    </div>
  )
}

const FIRST_SHOWN = 8

function SuggestionList({ title, list, model }: { title: string; list: Suggestion[]; model: Model }) {
  const [all, setAll] = useState(false)
  if (list.length === 0) return null
  const id = title.replace(/\W+/g, '-')
  const nameOf = (ingredientId: string) => model.catalog.ingredients.get(ingredientId)!.name.toLowerCase()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-lg font-semibold">{title}</h2>
      <ul className="grid gap-2 xl:grid-cols-2">
        {(all ? list : list.slice(0, FIRST_SHOWN)).map(({ recipe, missing, skippable, fit }) => (
          <li key={recipe.id}>
            <a href={href(`mon-an/${recipe.id}`)} className="card flex h-full items-center gap-3 px-3 py-2.5 hover:border-cobalt">
              <DishRow recipe={recipe} model={model} fit={fit}>
                {missing.length > 0 && <span className="block text-sm font-semibold text-notice-ink">Thiếu {missing.map((m) => nameOf(m.id)).join(', ')}</span>}
                {skippable.length > 0 && <span className="block text-sm text-ink-soft">Không có {skippable.map(nameOf).join(', ')} vẫn nấu được</span>}
              </DishRow>
            </a>
          </li>
        ))}
      </ul>
      {!all && list.length > FIRST_SHOWN && (
        <button type="button" className="btn btn-quiet btn-small mt-2 -ml-3" onClick={() => setAll(true)}>Xem thêm {list.length - FIRST_SHOWN} món</button>
      )}
    </section>
  )
}

function StaplesSheet({ model: { app, catalog, staples }, onClose }: { model: Model; onClose: () => void }) {
  const items = [...staples].flatMap((id) => catalog.ingredients.get(id) ?? []).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return (
    <Sheet title="Gia vị luôn có" onClose={onClose}>
      <div className="space-y-4">
        <p>Những thứ này app coi như lúc nào cũng sẵn: không đưa vào danh sách đi chợ, không tính là thiếu khi gợi ý món.</p>
        <IngredientPicker label="Thêm thứ luôn có" placeholder="Ví dụ: gạo tẻ" catalog={catalog} exclude={staples} onPick={app.toggleStaple} />
        <ul className="flex flex-wrap gap-2 pb-40">
          {items.map(({ id, name }) => (
            <li key={id}>
              <button type="button" className="btn btn-soft btn-small font-normal text-ink" aria-label={`Bỏ ${name}`} onClick={() => app.toggleStaple(id)}>
                {name} <CloseIcon size={15} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
