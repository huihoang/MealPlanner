import { dayLabel, shortDate } from '../../domain/dates'
import { evaluateDay, mealNutrition, SLOT_LABEL } from '../../domain/day'
import { roughMoney, num } from '../../domain/format'
import { nutrientMeters } from '../../domain/meters'
import { UNKNOWN_DISH } from '../../domain/nutrition'
import { checkRecipe } from '../../domain/suitability'
import { ALL_SLOTS, type DayPlan, type MealSlot } from '../../domain/types'
import { portionText } from '../../domain/units'
import { FitLabel, Good, Meter } from '../common'
import { AlertIcon, CheckIcon, PlusIcon } from '../icons'
import type { Model } from '../model'
import { DishPlate } from '../plate/DishPlate'
import { MEAL_NAME } from '../recipes/labels'
import { href } from '../router'
import type { PlanDialog } from './PlanPage'

interface Props {
  date: string
  day: DayPlan
  model: Model
  open: (dialog: PlanDialog) => void
  onCook: (date: string, slot: MealSlot) => void
}

export const dayTitle = (date: string) => `${dayLabel(date)}, ${shortDate(date)}`

export function DayCard({ date, day, model, open, onCook }: Props) {
  const { today, dayContext } = model
  const report = evaluateDay(day, dayContext)
  const { targets } = dayContext
  const kcal = targets && nutrientMeters(report, targets)[0]!
  const isToday = date === today
  const id = `ngay-${date}`
  const issues = [...report.hard.filter((i) => i.key !== 'mon').map((i) => ({ ...i, over: true })), ...report.soft.map((i) => ({ ...i, over: false }))]
  const planned = ALL_SLOTS.some((slot) => day[slot].items.length > 0)

  return (
    <section id={id} data-day={date} aria-labelledby={`${id}-ten`} className={`card flex scroll-mt-20 flex-col ${isToday ? 'rim' : ''}`}>
      <header className="px-4 pt-3.5 pb-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={`${id}-ten`} className="text-lg font-semibold">{dayTitle(date)}</h2>
          {isToday && <span className="mr-auto rounded-full bg-cobalt px-2.5 text-[13px] leading-6 font-semibold text-white">Hôm nay</span>}
          {planned && <span className="tabular-nums">{roughMoney(report.cost)}</span>}
        </div>
        {planned && (
          <div className="mt-2 space-y-1.5">
            <p className="flex justify-between gap-3 text-[15px]">
              <span data-testid="kcal">
                <strong className="font-semibold">{num(report.total.kcal, 0)}</strong>
                {targets && ` / ${num(targets.kcal, 0)}`} kcal
              </span>
              <span>đạm {num(report.total.protein, 0)} g</span>
            </p>
            {kcal && <Meter meter={kcal} />}
          </div>
        )}
      </header>

      <div className="flex-1 divide-y divide-line border-t border-line">
        {ALL_SLOTS.map((slot) => <MealBlock key={slot} {...{ date, day, slot, model, open, onCook }} />)}
      </div>

      {planned && targets && (
        <footer className="space-y-2 border-t border-line px-4 py-3">
          {report.good.length > 0 && <p className="flex flex-wrap gap-1.5">{report.good.map((text) => <Good key={text}>{text}</Good>)}</p>}
          {issues.map(({ key, text, over }) => (
            <p key={key} className={`flex gap-1.5 text-sm ${over ? 'text-over-ink' : 'text-notice-ink'}`}>
              <AlertIcon size={16} className="mt-0.5" />
              {text}
            </p>
          ))}
          <button type="button" className="btn btn-quiet btn-small -ml-3" onClick={() => open({ kind: 'dinh-duong', date })}>Chi tiết dinh dưỡng</button>
        </footer>
      )}
    </section>
  )
}

function MealBlock({ date, day, slot, model, open, onCook }: Props & { slot: MealSlot }) {
  const { app, catalog, profile, targets, today, dayContext } = model
  const meal = day[slot]
  const past = date < today
  const cooked = meal.cooked !== undefined
  const missed = past && !cooked && meal.items.length > 0
  const editable = !cooked && !past
  const labelId = `bua-${date}-${slot}`
  // Bữa phụ không có gì thì chỉ để lại nút thêm, cho đỡ dài.
  return (
    <div role="group" aria-labelledby={labelId} className={`px-4 py-2.5 ${missed ? 'text-ink-soft' : ''}`}>
      <div className="flex min-h-9 items-center gap-2">
        <h3 id={labelId} className="font-semibold text-cobalt">{SLOT_LABEL[slot]}</h3>
        {meal.items.length > 0 && <span className="mr-auto text-sm text-ink-soft">{num(mealNutrition(meal, dayContext).kcal, 0)} kcal</span>}
        {editable && (
          <button
            type="button" className={`btn btn-quiet btn-small w-9 px-0 ${meal.items.length === 0 ? 'ml-auto' : ''}`} aria-label={`Thêm món vào ${MEAL_NAME[slot]}`}
            onClick={() => open({ kind: 'them', date, slot })}
          >
            <PlusIcon size={19} />
          </button>
        )}
        {meal.items.length > 0 && (
          <button
            type="button" aria-pressed={cooked} onClick={() => onCook(date, slot)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-sm aria-pressed:border-ok aria-pressed:bg-ok-wash aria-pressed:text-ok-ink"
          >
            {cooked ? <CheckIcon size={16} /> : <span aria-hidden="true" className="size-3.5 rounded-full border-[1.6px] border-line-strong" />}
            Đã nấu
          </button>
        )}
      </div>
      {missed && <p className="text-sm">Đã qua, chưa đánh dấu nấu</p>}
      {meal.items.length === 0 && meal.emptyReason && <p className="pb-1 text-sm text-notice-ink">{meal.emptyReason}</p>}
      {meal.items.length > 0 && (
        <ul className={missed ? 'opacity-60' : ''}>
          {meal.items.map((item, index) => {
            const recipe = catalog.recipes.get(item.recipeId)
            if (!recipe) {
              return (
                <li key={`${item.recipeId}-${index}`} className="flex min-h-12 items-center justify-between text-ink-soft">
                  <span className="first-letter:uppercase">{UNKNOWN_DISH}</span>
                  {editable && <button type="button" className="btn btn-quiet btn-small -mr-2" aria-label={`Bỏ ${UNKNOWN_DISH}`} onClick={() => app.removeItem(date, slot, index)}>Bỏ</button>}
                </li>
              )
            }
            const fit = editable ? checkRecipe(recipe, profile, targets, catalog) : null
            return (
              <li key={`${item.recipeId}-${index}`} className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <a href={href(`mon-an/${recipe.id}?phan=${item.portion}`)} className="group flex min-h-12 items-center gap-2.5 py-1 leading-snug">
                    <DishPlate recipe={recipe} catalog={catalog} size={42} />
                    <span className="min-w-0 flex-1">
                      <span className="block group-hover:text-cobalt group-hover:underline">{recipe.name}</span>
                      <span className="block text-sm text-ink-soft">{portionText(recipe, item.portion)}</span>
                    </span>
                  </a>
                  {fit && <div className="pb-1 pl-[52px] leading-snug empty:hidden"><FitLabel fit={fit} /></div>}
                </div>
                {editable && (
                  <button type="button" className="btn btn-quiet btn-small -mr-2 mt-1.5" aria-label={`Đổi ${recipe.name}`} onClick={() => open({ kind: 'doi', date, slot, index })}>
                    Đổi
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
