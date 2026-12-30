import type { ReactNode } from 'react'
import { roughMoney, num } from '../../domain/format'
import { dishCost, dishNutrition } from '../../domain/nutrition'
import { checkRecipe, type Suitability } from '../../domain/suitability'
import type { Recipe } from '../../domain/types'
import { FitLabel } from '../common'
import type { Model } from '../model'
import { DishPlate } from '../plate/DishPlate'

interface Props {
  recipe: Recipe
  model: Model
  portion?: number
  fit?: Suitability
  children?: ReactNode
}

/** Ruột của một dòng món: đĩa, tên, thời gian, năng lượng, giá, nhãn không hợp. */
export function DishRow({ recipe, model: { catalog, profile, targets }, portion = 1, fit, children }: Props) {
  const conditions = profile?.conditions ?? []
  const { kcal } = dishNutrition(recipe, portion, catalog, conditions)
  return (
    <>
      <DishPlate recipe={recipe} catalog={catalog} size={56} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-semibold">{recipe.name}</span>
        <span className="block text-sm text-ink-soft">
          {num(recipe.minutes, 0)} phút · {num(kcal, 0)} kcal · {roughMoney(dishCost(recipe, portion, catalog, conditions))}
        </span>
        <FitLabel fit={fit ?? checkRecipe(recipe, profile, targets, catalog)} />
        {children}
      </span>
    </>
  )
}
