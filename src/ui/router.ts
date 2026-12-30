import { useLayoutEffect, useSyncExternalStore } from 'react'

export const href = (path: string) => `#/${path}`

export function go(path: string): void {
  window.location.hash = href(path)
}

export interface Route {
  /** Các phần của đường dẫn, ví dụ `['mon-an', 'pho-bo', 'sua']`. */
  parts: string[]
  query: URLSearchParams
}

/** Ghi vào từng mục lịch sử của trình duyệt. */
interface Entry {
  key: string
  /** Trang ngay trước đó trong app, `null` nếu đây là trang đầu. */
  from: string | null
}

const newKey = () => `${Date.now()}-${Math.random()}`
let current: Entry = { key: '', from: null }
let currentHash: string | null = null
/** Vị trí cuộn của từng mục, để quay lại đúng chỗ đang xem dở. */
const positions = new Map<string, number>()

function subscribe(onChange: () => void): () => void {
  const listener = () => {
    positions.set(current.key, window.scrollY)
    onChange()
  }
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  useLayoutEffect(() => {
    history.scrollRestoration = 'manual'
    const visited = history.state as Entry | null
    if (visited?.key) {
      current = visited
    } else {
      current = { key: newKey(), from: currentHash }
      history.replaceState(current, '')
    }
    currentHash = hash
    window.scrollTo(0, positions.get(current.key) ?? 0)
  }, [hash])
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?')
  return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(query) }
}

/** Đang quay lại một trang đã xem, nên trang đó phải giữ nguyên chỗ đang xem dở. */
export function isReturning(): boolean {
  const entry = history.state as Entry | null
  return entry !== null && positions.has(entry.key)
}

/** Thay địa chỉ hiện tại, để nút quay lại không đưa về form vừa lưu hay món vừa xoá. */
export function replace(path: string): void {
  history.replaceState({ key: newKey(), from: current.from } satisfies Entry, '', href(path))
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

/** Quay lại trang trước, hoặc về `fallback` khi trang này được mở thẳng từ ngoài. */
export function back(fallback: string): void {
  if (current.from === null) replace(fallback)
  else history.back()
}

/** Về đúng trang `path`: lùi lại nếu vừa từ đó sang, không thì thay trang hiện tại. */
export function returnTo(path: string): void {
  if (current.from?.split('?')[0] === href(path)) history.back()
  else replace(path)
}
