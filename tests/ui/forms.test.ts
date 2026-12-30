import { describe, expect, test } from 'vitest'
import { buildCatalog } from '../../src/data/catalog'
import { initialData, parseData, type AppData } from '../../src/store/schema'
import { emptyIngredientForm, readIngredientForm, type IngredientErrors, type IngredientForm } from '../../src/ui/recipes/ingredientForm'
import { emptyRecipeForm, readRecipeForm, type RecipeErrors, type RecipeForm } from '../../src/ui/recipes/recipeForm'

const catalog = buildCatalog()

const readRecipe = (change: Partial<RecipeForm>) =>
  readRecipeForm({ ...emptyRecipeForm(), name: 'Canh nhà', minutes: '15', items: [{ id: 'bun', count: '100', unit: 'g' }], steps: 'Nấu.', ...change }, (id) => catalog.ingredients.get(id))
const nutrition = { kcal: '30', protein: '3', carb: '4', sugar: '1', fat: '0', satFat: '0', fiber: '2', sodium: '20' }
const readIngredient = (change: Partial<IngredientForm>) => readIngredientForm({ ...emptyIngredientForm('Rau rừng'), nutrition, ...change })

/** Lưu rồi mở lại app thì có mất gì không. */
const lostAfterSaving = (data: Partial<AppData>) => parseData(JSON.parse(JSON.stringify({ ...initialData(), ...data })))!.skipped

describe('món tự thêm', () => {
  test.each<[string, Partial<RecipeForm>, keyof RecipeErrors, RegExp]>([
    ['tên quá dài', { name: 'a'.repeat(101) }, 'name', /100/],
    ['cách gọi một phần quá dài', { serving: 'a'.repeat(31) }, 'serving', /30/],
    ['dán cả bài vào một bước', { steps: `Nấu.\n${'a'.repeat(2001)}` }, 'steps', /Bước 2/],
    ['lượng nhỏ đến mức làm tròn về 0', { items: [{ id: 'trung-ga', count: '0,0001', unit: 'quả' }] }, 'items', /Trứng gà.*lớn hơn 0/],
    ['lượng quá lớn cho một phần', { items: [{ id: 'bun', count: '6.000', unit: 'g' }] }, 'items', /Bún.*5 kg/],
    ['thời gian quá dài', { minutes: '100.000' }, 'minutes', /phút/],
  ])('%s: báo ngay dưới ô, không lưu', (_name, change, field, message) => {
    const result = readRecipe(change)
    expect('errors' in result && result.errors[field]).toMatch(message)
  })

  test('mọi thứ form nhận thì lưu rồi mở lại vẫn còn', () => {
    const result = readRecipe({
      name: 'a'.repeat(100), serving: 'b'.repeat(30), minutes: '10.000', steps: Array.from({ length: 40 }, () => 'c'.repeat(2000)).join('\n'),
      items: [{ id: 'bun', count: '5.000', unit: 'g' }, { id: 'trung-ga', count: '0,01', unit: 'quả' }],
    })
    if ('errors' in result) throw new Error(JSON.stringify(result.errors))
    expect(lostAfterSaving({ customRecipes: [{ ...result.recipe, id: 'mon-1', custom: true }] })).toBe('')
  })
})

describe('nguyên liệu tự thêm', () => {
  test.each<[string, Partial<IngredientForm>, keyof IngredientErrors, RegExp]>([
    ['tên quá dài', { name: 'a'.repeat(101) }, 'name', /100/],
    ['đơn vị bán quá dài', { sellLabel: 'a'.repeat(31) }, 'sell', /30/],
    ['đơn vị bán nặng vô lý', { sellGrams: '9'.repeat(9) }, 'sell', /100 kg/],
    ['giá vô lý', { price: '9'.repeat(12) }, 'price', /giá/i],
    ['hơn 100g đạm trong 100g', { nutrition: { ...nutrition, protein: '120' } }, 'nutrition', /100g/],
    ['năng lượng cao hơn cả dầu ăn', { nutrition: { ...nutrition, kcal: '1.200' } }, 'nutrition', /100g/],
  ])('%s: báo ngay dưới ô, không lưu', (_name, change, field, message) => {
    const result = readIngredient(change)
    expect('errors' in result && result.errors[field]).toMatch(message)
  })

  test('mọi thứ form nhận thì lưu rồi mở lại vẫn còn', () => {
    const result = readIngredient({
      name: 'a'.repeat(100), sellLabel: 'b'.repeat(30), sellGrams: '100.000', price: '100.000.000',
      nutrition: { kcal: '900', protein: '0', carb: '0', sugar: '0', fat: '100', satFat: '100', fiber: '0', sodium: '40.000' },
    })
    if ('errors' in result) throw new Error(JSON.stringify(result.errors))
    expect(lostAfterSaving({ customIngredients: [{ ...result.ingredient, id: 'nl-1', custom: true }] })).toBe('')
  })
})
