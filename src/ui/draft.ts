import { useState } from 'react'
import { create } from 'zustand'

/** Những form đang gõ dở. Nằm ngoài trang để sang trang khác rồi quay lại vẫn còn, tắt app thì mất. */
const useDrafts = create<Record<string, unknown>>(() => ({}))

export const hasDraft = (key: string) => useDrafts.getState()[key] !== undefined
export const clearDrafts = () => useDrafts.setState({}, true)

interface Draft<T> {
  form: T
  change: (next: (form: T) => T) => void
  /** Mở trang ra đã có bản gõ dở từ trước, trang phải nói rõ đó là bản chưa lưu. */
  resumed: boolean
  clear: () => void
}

export function useDraft<T extends object>(key: string, initial: () => T): Draft<T> {
  const draft = useDrafts((s) => s[key]) as T | undefined
  const [start] = useState(initial)
  const [resumed, setResumed] = useState(draft !== undefined)
  return {
    form: draft ?? start,
    change: (next) => useDrafts.setState((s) => ({ [key]: next((s[key] as T | undefined) ?? start) })),
    resumed,
    clear: () => {
      useDrafts.setState({ [key]: undefined })
      setResumed(false)
    },
  }
}
