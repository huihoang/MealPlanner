import type { ReactNode } from 'react'
import { BasketIcon, BowlIcon, CalendarIcon, FridgeIcon, LeftIcon, PersonIcon } from './icons'
import { back, href } from './router'

const TABS = [
  { path: 'thuc-don', label: 'Thực đơn', Icon: CalendarIcon },
  { path: 'mon-an', label: 'Món ăn', Icon: BowlIcon },
  { path: 'tu-lanh', label: 'Tủ lạnh', Icon: FridgeIcon },
  { path: 'di-cho', label: 'Đi chợ', Icon: BasketIcon },
]
const PROFILE = { path: 'ho-so', label: 'Hồ sơ', Icon: PersonIcon }

/** Thanh dưới trên điện thoại, cột trái trên máy tính. */
export function Nav({ current }: { current: string }) {
  return (
    <>
      <nav aria-label="Các trang" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map(({ path, label, Icon }) => (
          <a key={path} href={href(path)} aria-current={current === path ? 'page' : undefined} className="group flex flex-col items-center gap-0.5 pt-1.5 pb-2 text-[13px] text-ink-soft aria-[current]:font-semibold aria-[current]:text-cobalt">
            <span className="rounded-full px-4 py-0.5 group-aria-[current]:bg-cobalt-wash">
              <Icon size={23} />
            </span>
            {label}
          </a>
        ))}
      </nav>
      <nav aria-label="Các trang" className="fixed inset-y-0 left-0 z-10 hidden w-56 flex-col gap-1 border-r border-line bg-white p-4 lg:flex">
        <p className="mb-3 px-3 pt-1 text-lg leading-tight font-bold">Smart Meal Planner</p>
        {[...TABS, PROFILE].map(({ path, label, Icon }) => (
          <a
            key={path} href={href(path)} aria-current={current === path ? 'page' : undefined}
            className="flex min-h-11 items-center gap-3 rounded-control px-3 hover:bg-porcelain last:mt-auto aria-[current]:bg-cobalt-wash aria-[current]:font-semibold aria-[current]:text-cobalt"
          >
            <Icon size={21} />
            {label}
          </a>
        ))}
      </nav>
    </>
  )
}

interface PageProps {
  title: string
  children: ReactNode
  actions?: ReactNode
  /** Trang con: có nút quay lại, về đây nếu mở thẳng từ ngoài. */
  backTo?: string
  /** Trang chào: chưa có lối sang trang khác. */
  bare?: boolean
}

export function Page({ title, children, actions, backTo, bare }: PageProps) {
  return (
    <main className="mx-auto max-w-[1240px] px-4 pt-3 pb-28 sm:px-6 lg:pt-7 lg:pb-12">
      <header className="mb-4 flex min-h-11 items-center gap-2">
        {backTo && (
          <button type="button" className="btn btn-quiet -ml-2 w-11 px-0" aria-label="Quay lại" onClick={() => back(backTo)}>
            <LeftIcon size={24} />
          </button>
        )}
        <h1 className="min-w-0 flex-1 text-[26px] leading-tight font-bold tracking-tight">{title}</h1>
        {actions}
        {!backTo && !bare && (
          <nav aria-label="Tài khoản" className="lg:hidden">
            <a href={href(PROFILE.path)} className="flex size-11 items-center justify-center rounded-full bg-white text-cobalt ring-1 ring-line" aria-label={PROFILE.label}>
              <PersonIcon size={22} />
            </a>
          </nav>
        )}
      </header>
      {children}
    </main>
  )
}
