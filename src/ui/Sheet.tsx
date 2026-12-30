import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  /** Hàng nút cố định ở đáy. */
  footer?: ReactNode
  /** Bên trong có chữ đang gõ: lỡ chạm ra ngoài thì không đóng. */
  guarded?: boolean
}

/** Hộp thoại trượt lên từ đáy trên điện thoại, nằm giữa trên máy tính. */
export function Sheet({ title, onClose, children, footer, guarded }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // Đóng trước khi gỡ khỏi trang thì trình duyệt mới trả con trỏ về nút đã mở nó.
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Sự kiện huỷ của ô chọn file bên trong cũng nổi lên đây.
        if (event.target !== ref.current) return
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (ref.current && !ref.current.open) onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current && !guarded) onClose()
      }}
    >
      <header className="flex items-center gap-3 border-b border-line py-2 pr-2 pl-5">
        <h2 id={titleId} className="min-w-0 flex-1 py-1 text-lg font-semibold">
          {title}
        </h2>
        <button type="button" className="btn btn-quiet w-11 px-0" aria-label="Đóng" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
      {footer && <footer className="flex flex-wrap gap-2 border-t border-line px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] [&>*]:flex-1">{footer}</footer>}
    </dialog>
  )
}
