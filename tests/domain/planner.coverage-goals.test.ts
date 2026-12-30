import { test } from 'vitest'
import { expectCovered } from './coverage'

test.each(['giu-can', 'giam-can', 'tang-co'] as const)('%s, ăn thường', (goal) => expectCovered({ goal }))
test.each(['giu-can', 'giam-can', 'tang-co'] as const)('%s, vegan', (goal) => expectCovered({ goal, vegan: true }))
