import { create } from 'zustand'
import type { PersistStorage } from 'zustand/middleware'
import { DATA_VERSION, isRecord, parseData, type AppData } from './schema'

interface StorageStatus {
  /** Trình duyệt không cho lưu: hết chỗ, hoặc đang ở chế độ ẩn danh. */
  failed: boolean
  /** Dữ liệu cũ không đọc được hết. `what` là những phần đã bỏ qua, rỗng khi không đọc được gì. `raw` là nội dung bản cũ. */
  lost: { raw: string; what: string } | null
}

export const useStorageStatus = create<StorageStatus>(() => ({ failed: false, lost: null }))

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
    if (useStorageStatus.getState().failed) useStorageStatus.setState({ failed: false })
  } catch {
    useStorageStatus.setState({ failed: true })
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    useStorageStatus.setState({ failed: true })
    return null
  }
}

function unwrap(raw: string): { state?: unknown; version?: unknown } {
  try {
    const saved: unknown = JSON.parse(raw)
    return isRecord(saved) ? saved : {}
  } catch {
    return {}
  }
}

export const browserStorage: PersistStorage<AppData> = {
  getItem: (key) => {
    const raw = read(key)
    if (raw === null) return null
    const { state, version } = unwrap(raw)
    const parsed = parseData(state)
    // Lần lưu tới sẽ ghi đè, nên giữ riêng bản gốc khi chưa chắc đã đọc hết.
    if (parsed?.skipped !== '' || version !== DATA_VERSION) write(`${key}.hong`, raw)
    if (parsed?.skipped !== '') useStorageStatus.setState({ lost: { raw, what: parsed?.skipped ?? '' } })
    return parsed && { state: parsed.data, version: DATA_VERSION }
  },
  setItem: (key, value) => write(key, JSON.stringify(value)),
  removeItem: (key) => {
    try {
      localStorage.removeItem(key)
    } catch {
      useStorageStatus.setState({ failed: true })
    }
  },
}
