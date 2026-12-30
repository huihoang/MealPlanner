import { useId, useState } from 'react'
import { searchByName } from '../../domain/search'
import { checkRecipe, isSuitable, type Suitability } from '../../domain/suitability'
import type { MealSlot, Recipe } from '../../domain/types'
import { FitNotes } from '../common'
import { SearchIcon } from '../icons'
import type { Model } from '../model'
import { DishRow } from '../recipes/DishRow'

const SHOWN = 30

interface Props {
  model: Model
  slot: MealSlot
  /** Món cùng loại với món này xếp lên trước. */
  like?: Recipe
  onPick: (recipe: Recipe) => void
}

/** Chọn một món bất kỳ. Món không hợp hoặc chưa xét được vẫn chọn được, nhưng phải xác nhận sau khi đọc lý do. */
export function DishPicker({ model, slot, like, onPick }: Props) {
  const { catalog, profile, targets } = model
  const [query, setQuery] = useState('')
  const [doubt, setDoubt] = useState<{ recipe: Recipe; fit: Suitability } | null>(null)
  const id = useId()

  if (doubt) {
    return (
      <div className="space-y-4">
        <p className="font-semibold">{doubt.recipe.name}</p>
        <FitNotes fit={doubt.fit} />
        <div className="flex gap-2 [&>*]:flex-1">
          <button type="button" className="btn btn-soft" onClick={() => setDoubt(null)}>Chọn món khác</button>
          <button type="button" className="btn btn-danger" onClick={() => onPick(doubt.recipe)}>Vẫn thêm món</button>
        </div>
      </div>
    )
  }

  const available = [...catalog.recipes.values()].filter((r) => !r.deleted)
  const candidates = (query.trim() ? searchByName(available, query) : available.filter((r) => r.slots.includes(slot)))
    .map((recipe) => ({ recipe, fit: checkRecipe(recipe, profile, targets, catalog) }))
  if (!query.trim()) {
    const order = ({ recipe, fit }: (typeof candidates)[number]) => (isSuitable(fit) ? 0 : 2) + (like && recipe.role !== like.role ? 1 : 0)
    candidates.sort((a, b) => order(a) - order(b))
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <label htmlFor={id} className="sr-only">Tìm món</label>
        <SearchIcon className="pointer-events-none absolute top-3 left-3 text-ink-soft" />
        <input id={id} type="search" className="input pl-10" placeholder="Tìm món" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <ul className="divide-y divide-line">
        {candidates.slice(0, SHOWN).map(({ recipe, fit }) => (
          <li key={recipe.id}>
            <button
              type="button" className="flex w-full items-center gap-3 rounded-control py-2.5 hover:bg-porcelain"
              onClick={() => (isSuitable(fit) ? onPick(recipe) : setDoubt({ recipe, fit }))}
            >
              <DishRow recipe={recipe} model={model} fit={fit} />
            </button>
          </li>
        ))}
      </ul>
      {candidates.length === 0 && <p className="py-4 text-center text-ink-soft">Không có món nào tên như vậy</p>}
      {candidates.length > SHOWN && <p className="text-center text-sm text-ink-soft">Còn {candidates.length - SHOWN} món nữa, gõ tên để tìm.</p>}
    </div>
  )
}
