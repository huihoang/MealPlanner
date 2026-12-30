import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { searchByName } from '../domain/search'
import type { Catalog } from '../domain/types'

interface Props {
  label: string
  placeholder?: string
  catalog: Catalog
  /** Những thứ đã chọn rồi, không gợi ý lại. */
  exclude?: ReadonlySet<string>
  onPick: (id: string) => void
  /** Có thì cho tạo nguyên liệu mới từ chữ đang gõ. */
  onCreate?: (name: string) => void
}

const MAX_OPTIONS = 7

/** Gõ tên, Enter là chọn dòng đầu, ô trống lại ngay để nhập tiếp. */
export function IngredientPicker({ label, placeholder, catalog, exclude, onPick, onCreate }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)

  const all = [...catalog.ingredients.values()].filter((i) => !i.deleted)
  const found = searchByName(all, query)
  const matches = found.filter((i) => !exclude?.has(i.id)).slice(0, MAX_OPTIONS)
  const name = query.trim()
  const canCreate = onCreate !== undefined && name !== '' && !all.some((i) => i.name.toLowerCase() === name.toLowerCase())
  const count = matches.length + (canCreate ? 1 : 0)
  const showing = open && name !== ''

  function choose(index: number) {
    const match = matches[index]
    if (match) onPick(match.id)
    else if (canCreate) onCreate(name)
    else return
    setQuery('')
    setActive(0)
    if (match) input.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (count > 0) setActive((active + (event.key === 'ArrowDown' ? 1 : count - 1)) % count)
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (showing) choose(active)
    } else if (event.key === 'Escape' && showing) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1 block text-[15px] font-semibold">
        {label}
      </label>
      <input
        ref={input} id={id} role="combobox" className="input" type="text" autoComplete="off" value={query} placeholder={placeholder}
        aria-expanded={showing} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={showing && count > 0 ? `${id}-${active}` : undefined}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showing && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-control border border-line-strong bg-white py-1 shadow-lg">
          {matches.map((ingredient, i) => (
            <Option key={ingredient.id} id={`${id}-${i}`} selected={i === active} onChoose={() => choose(i)}>
              {ingredient.name}
            </Option>
          ))}
          {canCreate && (
            <Option id={`${id}-${matches.length}`} selected={active === matches.length} onChoose={() => choose(matches.length)}>
              <span className="text-cobalt">Tạo nguyên liệu mới “{name}”</span>
            </Option>
          )}
          {count === 0 && <li className="px-3 py-2.5 text-ink-soft">{found.length > 0 ? 'Đã có trong danh sách' : 'Không có nguyên liệu nào tên như vậy'}</li>}
        </ul>
      )}
    </div>
  )
}

function Option({ id, selected, onChoose, children }: { id: string; selected: boolean; onChoose: () => void; children: React.ReactNode }) {
  return (
    <li
      id={id} role="option" aria-selected={selected} className={`cursor-pointer px-3 py-2.5 hover:bg-cobalt-wash ${selected ? 'bg-cobalt-wash' : ''}`}
      // Giữ con trỏ trong ô nhập, để danh sách không đóng trước khi kịp chọn.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onChoose}
    >
      {children}
    </li>
  )
}
