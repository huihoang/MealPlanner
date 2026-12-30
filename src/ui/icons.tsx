import type { ReactNode } from 'react'

function icon(children: ReactNode) {
  return function Icon({ size = 20, className = '' }: { size?: number; className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}
      >
        {children}
      </svg>
    )
  }
}

export const CalendarIcon = icon(<><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 2.8v4M16 2.8v4M8 14.2h3M8 17h6" /></>)
export const BowlIcon = icon(<><path d="M3 11.5h18c0 4.4-2.7 7.4-6 8.5H9c-3.3-1.1-6-4.1-6-8.5Z" /><path d="M8.5 8c-1-1.4 1-2.4 0-4M12.5 8c-1-1.4 1-2.4 0-4M16.5 8c-1-1.4 1-2.4 0-4" /></>)
export const FridgeIcon = icon(<><rect x="5" y="2.8" width="14" height="18.4" rx="3" /><path d="M5 10h14M8.8 6v1.6M8.8 13.2v3" /></>)
export const BasketIcon = icon(<><path d="M3.2 10h17.6l-1.7 8.6a2.4 2.4 0 0 1-2.4 1.9H7.3a2.4 2.4 0 0 1-2.4-1.9L3.2 10Z" /><path d="M7.5 10 11 3.8M16.5 10 13 3.8M9.5 13.6v3.4M14.5 13.6v3.4" /></>)
export const PersonIcon = icon(<><circle cx="12" cy="8" r="4.2" /><path d="M4 20.5c.9-3.9 4.1-5.8 8-5.8s7.1 1.9 8 5.8" /></>)
export const SearchIcon = icon(<><circle cx="10.8" cy="10.8" r="6.6" /><path d="m15.8 15.8 4.6 4.6" /></>)
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />)
export const MinusIcon = icon(<path d="M5 12h14" />)
export const CheckIcon = icon(<path d="m4.8 12.6 4.7 4.7L19.4 7" />)
export const AlertIcon = icon(<><path d="M12 3.8 21.4 20H2.6L12 3.8Z" /><path d="M12 10v4.4M12 17.2v.1" /></>)
export const InfoIcon = icon(<><circle cx="12" cy="12" r="8.8" /><path d="M12 11v5M12 7.7v.1" /></>)
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />)
export const LeftIcon = icon(<path d="m14.5 5.5-6.5 6.5 6.5 6.5" />)
export const RightIcon = icon(<path d="m9.5 5.5 6.5 6.5-6.5 6.5" />)
export const CopyIcon = icon(<><rect x="8.5" y="8.5" width="12" height="12" rx="2.4" /><path d="M15.5 8.5V5.9a2.4 2.4 0 0 0-2.4-2.4H5.9a2.4 2.4 0 0 0-2.4 2.4v7.2a2.4 2.4 0 0 0 2.4 2.4h2.6" /></>)
