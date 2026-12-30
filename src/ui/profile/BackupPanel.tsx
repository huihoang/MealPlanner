import { useId, useState } from 'react'
import { toDateKey } from '../../domain/dates'
import { exportBackup, parseBackup, type BackupResult } from '../../store/backup'
import { dataOf, useApp } from '../../store/store'
import { Note } from '../common'
import { downloadText } from '../download'
import { clearDrafts } from '../draft'
import { Sheet } from '../Sheet'
import { showToast } from '../toast'

export function BackupPanel() {
  return (
    <section className="card space-y-3 p-4 sm:p-5" aria-labelledby="sao-luu">
      <h2 id="sao-luu" className="text-lg font-semibold">Sao lưu</h2>
      <p>Dữ liệu chỉ nằm trong trình duyệt này. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng hãy tải một file về.</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button" className="btn btn-soft btn-small"
          onClick={() => downloadText(`thuc-don-sao-luu-${toDateKey(new Date())}.json`, exportBackup(dataOf(useApp.getState())))}
        >
          Tải file sao lưu
        </button>
        <RestoreBackup />
      </div>
    </section>
  )
}

/** Nút chọn file, báo lỗi khi không đọc được, và hỏi lại trước khi thay dữ liệu đang có. */
export function RestoreBackup() {
  const replaceAll = useApp((s) => s.replaceAll)
  const [error, setError] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<Extract<BackupResult, { ok: true }> | null>(null)
  const inputId = useId()

  async function read(file: File | undefined) {
    if (!file) return
    const result = parseBackup(await file.text())
    setError(result.ok ? null : result.error)
    setIncoming(result.ok ? result : null)
  }

  return (
    <>
      <label htmlFor={inputId} className="btn btn-quiet btn-small has-focus-visible:outline-2">
        Nhập file sao lưu
        <input
          id={inputId} type="file" accept=".json,application/json" className="sr-only" aria-label="Chọn file sao lưu"
          onChange={(e) => {
            void read(e.target.files?.[0])
            // Để chọn lại đúng file đó lần nữa vẫn được đọc.
            e.target.value = ''
          }}
        />
      </label>
      {error && <div className="w-full"><Note tone="over" role="alert">{error}</Note></div>}
      {incoming && (
        <Sheet
          title="Thay dữ liệu đang có?"
          onClose={() => setIncoming(null)}
          footer={
            <>
              <button type="button" className="btn btn-soft" onClick={() => setIncoming(null)}>Để nguyên</button>
              <button
                type="button" className="btn btn-primary"
                onClick={() => {
                  replaceAll({ ...incoming.state, welcomed: true })
                  clearDrafts()
                  setIncoming(null)
                  showToast({ text: 'Đã nhập dữ liệu từ file' })
                }}
              >
                Thay dữ liệu
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <p>Hồ sơ, thực đơn, tủ lạnh, giá và món của bạn trên máy này sẽ được thay bằng nội dung trong file.</p>
            {incoming.skipped !== '' && <Note tone="notice">File bị hỏng một phần: không đọc được {incoming.skipped}. Phần đó sẽ không có sau khi nhập.</Note>}
          </div>
        </Sheet>
      )}
    </>
  )
}
