import { useId } from 'react'
import { create } from 'zustand'
import { SLOT_LABEL } from '../../domain/day'
import { searchByName } from '../../domain/search'
import { checkRecipe, isSuitable } from '../../domain/suitability'
import { ALL_SLOTS, type MealSlot } from '../../domain/types'
import { Empty } from '../common'
import { PlusIcon, SearchIcon } from '../icons'
import { useModel } from '../model'
import { Page } from '../Page'
import { href } from '../router'
import { DishRow } from './DishRow'
import { ROLE_LABEL, ROLES } from './labels'

interface Filter {
  query: string
  slot: MealSlot | null
  vegan: boolean
  suitable: boolean
}

const NO_FILTER: Filter = { query: '', slot: null, vegan: false, suitable: false }
/** Nằm ngoài trang để xem một món rồi quay lại thì bộ lọc vẫn còn. */
const useFilter = create<Filter>(() => NO_FILTER)

export function RecipesPage() {
  const model = useModel()
  const { catalog, profile, targets } = model
  const filter = useFilter()
  const { query, slot, vegan, suitable } = filter
  const searchId = useId()
  const set = (change: Partial<Filter>) => useFilter.setState(change)

  const available = [...catalog.recipes.values()].filter((r) => !r.deleted)
  const found = (query.trim() ? searchByName(available, query) : available).filter(
    (recipe) =>
      (!slot || recipe.slots.includes(slot)) &&
      (!vegan || recipe.items.every(({ id }) => catalog.ingredients.get(id)?.animal === false)) &&
      (!suitable || isSuitable(checkRecipe(recipe, profile, targets, catalog))),
  )

  return (
    <Page title="Món ăn" actions={<a href={href('mon-an/moi')} className="btn btn-soft btn-small"><PlusIcon size={17} /> Thêm món</a>}>
      <div className="space-y-3">
        <div className="relative max-w-xl">
          <label htmlFor={searchId} className="sr-only">Tìm món</label>
          <SearchIcon className="pointer-events-none absolute top-3 left-3 text-ink-soft" />
          <input id={searchId} type="search" className="input pl-10" placeholder="Tìm món, ví dụ: canh chua" value={query} onChange={(e) => set({ query: e.target.value })} />
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_SLOTS.map((value) => (
            <FilterChip key={value} on={slot === value} onClick={() => set({ slot: slot === value ? null : value })}>{SLOT_LABEL[value]}</FilterChip>
          ))}
          <FilterChip on={vegan} onClick={() => set({ vegan: !vegan })}>Thuần chay</FilterChip>
          {profile && <FilterChip on={suitable} onClick={() => set({ suitable: !suitable })}>Hợp với tôi</FilterChip>}
        </div>
      </div>

      {found.length === 0 ? (
        <div className="mt-5">
          <Empty title="Không có món nào khớp">
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-soft" onClick={() => useFilter.setState(NO_FILTER)}>Bỏ lọc</button>
              <a href={href('mon-an/moi')} className="btn btn-quiet">Thêm món của bạn</a>
            </div>
          </Empty>
        </div>
      ) : (
        ROLES.map((role) => {
          const recipes = found.filter((r) => r.role === role)
          if (recipes.length === 0) return null
          return (
            <section key={role} aria-labelledby={`nhom-${role}`} className="mt-6">
              <h2 id={`nhom-${role}`} className="mb-2 text-lg font-semibold">
                {ROLE_LABEL[role]} <span className="font-normal text-ink-soft">{recipes.length}</span>
              </h2>
              <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {recipes.map((recipe) => (
                  <li key={recipe.id}>
                    <a href={href(`mon-an/${recipe.id}`)} className="card flex h-full items-center gap-3 px-3 py-2.5 hover:border-cobalt">
                      <DishRow recipe={recipe} model={model} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}
    </Page>
  )
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick}
      className="min-h-10 rounded-full border border-line-strong bg-white px-3.5 text-[15px] aria-pressed:border-cobalt aria-pressed:bg-cobalt aria-pressed:font-semibold aria-pressed:text-white"
    >
      {children}
    </button>
  )
}
