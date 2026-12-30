import { DATA_VERSION, isRecord, parseData, type AppData } from './schema'

const APP = 'smart-meal-planner'

export function exportBackup(state: AppData): string {
  return JSON.stringify({ app: APP, version: DATA_VERSION, data: state }, null, 2)
}

/** `skipped` là những phần trong file không đọc được, rỗng nếu đọc được hết. */
export type BackupResult = { ok: true; state: AppData; skipped: string } | { ok: false; error: string }

const NOT_OURS = 'File này không phải file sao lưu của app.'

export function parseBackup(text: string): BackupResult {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return { ok: false, error: NOT_OURS }
  }
  if (!isRecord(file)) return { ok: false, error: NOT_OURS }
  const isBackup = file.app === APP
  // "Bản cũ" mà app cho tải về khi dữ liệu trên máy hỏng là nguyên văn những gì trình duyệt lưu, không có tên app.
  if (!isBackup && (file.app !== undefined || !isRecord(file.state))) return { ok: false, error: NOT_OURS }
  if (typeof file.version === 'number' && file.version > DATA_VERSION) {
    return { ok: false, error: 'File này được tạo từ phiên bản mới hơn. Hãy cập nhật app rồi thử lại.' }
  }
  const parsed = parseData(isBackup ? file.data : file.state)
  if (parsed) return { ok: true, state: parsed.data, skipped: parsed.skipped }
  return { ok: false, error: isBackup ? 'File sao lưu bị hỏng, không đọc được gì. Dữ liệu đang có vẫn được giữ nguyên.' : NOT_OURS }
}
