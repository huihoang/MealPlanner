import type { Recipe } from '../../domain/types'
import { BREAKFAST } from './breakfast'
import { MAINS } from './mains'
import { ONE_DISH } from './onedish'
import { SNACKS } from './snacks'
import { STARCHES } from './starches'
import { VEGAN_MAINS } from './veganMains'
import { VEGETABLES } from './vegetables'

export const RECIPES: Recipe[] = [...BREAKFAST, ...ONE_DISH, ...MAINS, ...VEGAN_MAINS, ...VEGETABLES, ...STARCHES, ...SNACKS]
