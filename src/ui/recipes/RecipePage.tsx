import { useState } from 'react'
import { isBuiltInRecipe } from '../../data/catalog'
import { formatQty, roughMoney, num, parseNumber } from '../../domain/format'
import { adjustedItems, dishCost, dishNutrition } from '../../domain/nutrition'
import { checkRecipe } from '../../domain/suitability'
import type { Ingredient } from '../../domain/types'
import { PORTION_RANGE } from '../../store/store'
import { Empty, FitNotes, Note, NutritionTable, PortionStepper } from '../common'
import { IngredientSheet } from '../IngredientSheet'
import { useModel } from '../model'
import { Page } from '../Page'
import { DishPlate } from '../plate/DishPlate'
import { href, returnTo, type Route } from '../router'
import { Sheet } from '../Sheet'
import { showToast } from '../toast'
import { AddToPlanSheet } from './AddToPlanSheet'
import { ROLE_LABEL } from './labels'

function portionFrom(query: URLSearchParams): number {
  const asked = parseNumber(query.get('phan') ?? '')
  return asked === null ? 1 : Math.min(PORTION_RANGE.max, Math.max(PORTION_RANGE.min, asked))
}

export function RecipePage({ id, query }: { id: string; query: Route['query'] }) {
  const { catalog, profile, targets, app } = useModel()
  const [portion, setPortion] = useState(() => portionFrom(query))
  const [sheet, setSheet] = useState<'them' | 'xoa' | 'khoi-phuc' | Ingredient | null>(null)
  const recipe = catalog.recipes.get(id)

  if (!recipe) {
    return (
      <Page title="Món ăn" backTo="mon-an">
        <Empty title="Không tìm thấy món này">
          <a href={href('mon-an')} className="btn btn-soft">Xem tất cả món</a>
        </Empty>
      </Page>
    )
  }

  const conditions = profile?.conditions ?? []
  const fit = checkRecipe(recipe, profile, targets, catalog)
  const nutrition = dishNutrition(recipe, portion, catalog, conditions)
  const edited = recipe.custom && isBuiltInRecipe(id)

  return (
    <Page title={recipe.name} backTo="mon-an">
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            <DishPlate recipe={recipe} catalog={catalog} size={132} />
            <div className="flex-1 basis-[170px] space-y-2.5">
              <p>
                {ROLE_LABEL[recipe.role]} · {num(recipe.minutes, 0)} phút
                <br />
                <span className="font-semibold">{num(nutrition.kcal, 0)} kcal</span> · {roughMoney(dishCost(recipe, portion, catalog, conditions))}
              </p>
              <PortionStepper recipe={recipe} portion={portion} onChange={setPortion} />
            </div>
          </div>

          <button type="button" className="btn btn-primary w-full lg:hidden" onClick={() => setSheet('them')}>Thêm vào thực đơn</button>

          {recipe.deleted && <Note tone="notice">Món này đã xoá khỏi danh sách.</Note>}
          <FitNotes fit={fit} />

          <section aria-labelledby="nguyen-lieu">
            <h2 id="nguyen-lieu" className="mb-2 text-lg font-semibold">Nguyên liệu</h2>
            <ul aria-labelledby="nguyen-lieu" className="card divide-y divide-line">
              {adjustedItems(recipe, catalog, conditions).map(({ id: ingredientId, g, reduced }) => {
                const ingredient = catalog.ingredients.get(ingredientId)
                if (!ingredient) return <li key={ingredientId} className="px-4 py-2.5 text-ink-soft">Nguyên liệu đã xoá, {num(g * portion, 0)}g</li>
                return (
                  <li key={ingredientId}>
                    <button type="button" className="flex min-h-11 w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left hover:bg-porcelain" onClick={() => setSheet(ingredient)}>
                      <span className="min-w-0">{ingredient.name}</span>
                      <span className="shrink-0 text-right">
                        <span className="font-semibold">{formatQty(ingredient, g * portion)}</span>
                        {reduced && <span className="block text-sm text-ink-soft">{ingredient.addedSugar ? 'đã giảm đường' : 'đã giảm mặn'}</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="mt-1.5 text-sm text-ink-soft">Bấm vào nguyên liệu để xem số liệu hoặc sửa giá.</p>
          </section>

          <section aria-labelledby="cach-nau">
            <h2 id="cach-nau" className="mb-2 text-lg font-semibold">Cách nấu</h2>
            <ol className="space-y-3.5">
              {recipe.steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-cobalt text-sm font-bold text-cobalt">{i + 1}</span>
                  <p className="max-w-[62ch] pt-0.5">{step}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-4">
          <button type="button" className="btn btn-primary w-full max-lg:hidden" onClick={() => setSheet('them')}>Thêm vào thực đơn</button>
          <section className="card px-4 py-3" aria-labelledby="dinh-duong">
            <h2 id="dinh-duong" className="mb-1 text-lg font-semibold">Dinh dưỡng</h2>
            <NutritionTable values={nutrition} />
            {nutrition.missing.length > 0 && <p className="mt-2 text-sm text-notice-ink">Chưa gồm {nutrition.missing.join(', ')}, vì chưa có số liệu.</p>}
            <p className="mt-2 text-sm text-ink-soft">Tính cho số phần đang chọn. Giá là ước lượng theo lượng dùng.</p>
          </section>
          <div className="flex flex-wrap gap-2">
            {!recipe.deleted && <a href={href(`mon-an/${id}/sua`)} className="btn btn-soft btn-small">Sửa món</a>}
            {edited && <button type="button" className="btn btn-quiet btn-small" onClick={() => setSheet('khoi-phuc')}>Khôi phục bản gốc</button>}
            {recipe.custom && !edited && !recipe.deleted && <button type="button" className="btn btn-danger btn-small" onClick={() => setSheet('xoa')}>Xoá món</button>}
            {recipe.deleted && <button type="button" className="btn btn-soft btn-small" onClick={() => app.restoreRecipe(id)}>Đưa món trở lại danh sách</button>}
          </div>
        </div>
      </div>

      {sheet === 'them' && <AddToPlanSheet recipe={recipe} portion={portion} fit={fit} onClose={() => setSheet(null)} />}
      {sheet === 'xoa' && (
        <Sheet
          title={`Xoá ${recipe.name}?`} onClose={() => setSheet(null)}
          footer={
            <>
              <button type="button" className="btn btn-soft" onClick={() => setSheet(null)}>Để lại</button>
              <button
                type="button" className="btn btn-danger"
                onClick={() => {
                  setSheet(null)
                  app.deleteRecipe(id)
                  returnTo('mon-an')
                  showToast({ text: 'Đã xoá món', action: { label: 'Hoàn tác', run: () => app.restoreRecipe(id) } })
                }}
              >
                Xoá món
              </button>
            </>
          }
        >
          <p>Món biến mất khỏi danh sách. Thực đơn đang dùng món này vẫn giữ nguyên.</p>
        </Sheet>
      )}
      {sheet === 'khoi-phuc' && (
        <Sheet
          title="Khôi phục bản gốc?" onClose={() => setSheet(null)}
          footer={
            <>
              <button type="button" className="btn btn-soft" onClick={() => setSheet(null)}>Giữ bản của tôi</button>
              <button
                type="button" className="btn btn-danger"
                onClick={() => {
                  setSheet(null)
                  app.restoreRecipe(id)
                  showToast({ text: 'Đã khôi phục bản gốc', action: { label: 'Hoàn tác', run: () => app.saveRecipe(recipe) } })
                }}
              >
                Khôi phục
              </button>
            </>
          }
        >
          <p>Những gì bạn đã sửa ở món này sẽ mất. Thực đơn dùng món này sẽ tính theo bản gốc.</p>
        </Sheet>
      )}
      {sheet !== null && typeof sheet === 'object' && <IngredientSheet ingredient={sheet} onClose={() => setSheet(null)} />}
    </Page>
  )
}
