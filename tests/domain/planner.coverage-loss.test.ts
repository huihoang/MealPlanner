import { test } from 'vitest'
import { expectCovered } from './coverage'

test.each(['tieu-duong', 'huyet-ap', 'gout', 'mo-mau'] as const)('%s + giảm cân', (condition) => expectCovered({ conditions: [condition], goal: 'giam-can' }))
