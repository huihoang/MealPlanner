import { searchKey } from './format'

const plain = (text: string) => text.normalize('NFC').toLowerCase().trim()

/** Số nhỏ là khớp hơn, `null` là không khớp. */
function rank(name: string, query: string): number | null {
  const exact = plain(name)
  const typed = plain(query)
  if (exact.startsWith(typed)) return 0
  if (` ${exact}`.includes(` ${typed}`)) return 1
  const key = searchKey(name)
  const wanted = searchKey(query)
  if (key.startsWith(wanted)) return 2
  if (` ${key}`.includes(` ${wanted}`)) return 3
  return key.includes(wanted) ? 4 : null
}

/** Tìm theo tên và tên gọi khác. Gõ không dấu vẫn ra, gõ đúng dấu thì xếp trước. */
export function searchByName<T extends { name: string; aliases?: string[] }>(list: readonly T[], query: string): T[] {
  if (!query.trim()) return []
  return list
    .flatMap((item) => {
      const own = rank(item.name, query)
      const others = (item.aliases ?? []).flatMap((alias) => rank(alias, query) ?? [])
      // Khớp tên gọi khác xếp sau tên chính ở cùng mức.
      const best = Math.min(own ?? Infinity, ...others.map((value) => value + 0.5))
      return best === Infinity ? [] : [{ item, best }]
    })
    .sort((a, b) => a.best - b.best || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name, 'vi'))
    .map(({ item }) => item)
}
