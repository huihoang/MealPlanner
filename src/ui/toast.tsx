import { useEffect } from 'react'
import { create } from 'zustand'

interface Toast {
  text: string
  action?: { label: string; run: () => void }
  /** Ở lại đến khi người dùng bấm. */
  sticky?: boolean
}

const useToast = create<{ toast: Toast | null }>(() => ({ toast: null }))
const VISIBLE_MS = 5000

export function showToast(toast: Toast): void {
  useToast.setState({ toast })
}

export function Toaster() {
  const toast = useToast((s) => s.toast)
  useEffect(() => {
    if (!toast || toast.sticky) return
    const timer = setTimeout(() => useToast.setState({ toast: null }), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 flex justify-center lg:bottom-6 lg:left-60">
      {toast && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-control bg-ink py-2 pr-2 pl-4 text-[15px] text-white shadow-lg">
          <span className="py-1 pr-2">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="min-h-9 rounded-lg bg-white/15 px-3 font-semibold hover:bg-white/25"
              onClick={() => {
                toast.action!.run()
                useToast.setState({ toast: null })
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
