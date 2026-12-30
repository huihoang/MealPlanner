import { expect, type Locator, type Page } from '@playwright/test'
import { INGREDIENTS } from '../../src/data/ingredients'
import type { Profile } from '../../src/domain/types'
import type { AppData } from '../../src/store/schema'

const KEY = 'smart-meal-planner'

/** Nam 35 tuổi, 170cm, 65kg, vận động vừa, không bệnh. */
export function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    birthYear: 1991, sex: 'nam', heightCm: 170, weightKg: 65, activity: 'vua', conditions: [], goal: 'giu-can',
    vegan: false, avoidAllergens: [], avoidIngredients: [], specialCare: false, snacks: true, ...overrides,
  }
}

/** Mở app lúc 8 giờ sáng thứ 2, 28/12/2026. Có `data` thì mở với dữ liệu đó, không thì như mở lần đầu. */
export async function open(page: Page, path = '', data?: Partial<AppData>, at = '2026-12-28T08:00:00+07:00') {
  await page.clock.install({ time: new Date(at) })
  if (data) {
    const state: AppData = {
      profile: null, welcomed: true, plan: {}, fridge: {}, prices: {}, customIngredients: [], customRecipes: [], bought: {}, manual: [],
      staples: INGREDIENTS.filter((i) => i.staple).map((i) => i.id), seed: 7, ...data,
    }
    await page.addInitScript(([key, value]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, value!)
    }, [KEY, JSON.stringify({ state, version: 1 })])
  }
  await page.goto(`/#/${path}`)
}

export const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true })
export const day = (page: Page, name: string) => page.getByRole('region', { name })
export const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).state as AppData, KEY)

export async function createPlan(page: Page) {
  await page.getByRole('button', { name: 'Tạo thực đơn tuần' }).click()
  await expect(day(page, 'Thứ 2, 28/12')).toBeVisible()
}

/** Tên các món của một bữa. */
export const dishes = (meal: Locator) => meal.getByRole('listitem').getByRole('link').allInnerTexts()
