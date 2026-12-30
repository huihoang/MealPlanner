import { test } from 'vitest'
import { expectCovered } from './coverage'

test.each(['tieu-duong', 'huyet-ap', 'gout', 'mo-mau'] as const)('%s, giữ cân', (condition) => expectCovered({ conditions: [condition] }))
test('tiểu đường + cao huyết áp + mỡ máu cao', () => expectCovered({ conditions: ['tieu-duong', 'huyet-ap', 'mo-mau'] }))
test('gout + cao huyết áp', () => expectCovered({ conditions: ['gout', 'huyet-ap'] }))
