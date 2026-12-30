import { useState, type FormEvent } from 'react'
import { money } from '../../domain/format'
import { AISLE_LABEL, buildShopping, shoppingText, unitText, type ShopLine } from '../../domain/shopping'
import type { Ingredient } from '../../domain/types'
import { Empty } from '../common'
import { CheckIcon, CloseIcon, CopyIcon } from '../icons'
import { IngredientSheet } from '../IngredientSheet'
import { useModel } from '../model'
import { Page } from '../Page'
import { PlanCheck } from '../PlanCheck'
import { href } from '../router'
import { Sheet } from '../Sheet'
import { showToast } from '../toast'

export function ShoppingPage() {
  const model = useModel()
  const { app, today, catalog, staples, profile } = model
  const { plan, fridge, bought, manual, toggleBought, addManual, toggleManual, removeManual, clearBought, removeFridge } = app
  const [sheet, setSheet] = useState<Ingredient | null>(null)
  const [plainText, setPlainText] = useState<string | null>(null)
  const [extra, setExtra] = useState('')

  const list = buildShopping({ plan, today, fridge, catalog, staples, conditions: profile?.conditions ?? [], bought })
  const nothing = list.groups.length === 0 && manual.length === 0
  const anyDone = Object.keys(bought).length > 0 || manual.some((item) => item.done)

  async function copy() {
    const text = shoppingText(list, manual)
    try {
      await navigator.clipboard.writeText(text)
      showToast({ text: 'Đã chép danh sách' })
    } catch {
      // Mở qua http trong mạng nhà thì trình duyệt chặn chép tự động.
      setPlainText(text)
    }
  }

  function tick({ id, name, status }: ShopLine) {
    if (!toggleBought(id, status, today)) showToast({ text: `${name} đã dùng một phần rồi, không bỏ dấu được. Muốn chỉnh thì sửa lượng ở Tủ lạnh` })
  }

  function add(event: FormEvent) {
    event.preventDefault()
    addManual(extra)
    setExtra('')
  }

  return (
    <Page title="Đi chợ" actions={!nothing && <button type="button" className="btn btn-soft btn-small" onClick={() => void copy()}><CopyIcon size={17} /> Chép danh sách</button>}>
      <div className="max-w-2xl space-y-5">
        <PlanCheck model={model} />
        {nothing ? (
          <Empty title="Chưa có gì phải mua">
            <p>Danh sách tự lấy từ những bữa chưa nấu trong thực đơn, trừ đi đồ có trong tủ lạnh.</p>
            <a href={href('thuc-don')} className="btn btn-soft">Mở thực đơn</a>
          </Empty>
        ) : (
          <div className="card rim px-4 py-3.5">
            <p className="flex items-baseline justify-between gap-3">
              <span>Còn phải mua</span>
              <strong data-testid="con-phai-mua" className="text-2xl font-bold tabular-nums">{money(list.total)}</strong>
            </p>
            {list.boughtTotal > 0 && (
              <p className="flex items-baseline justify-between gap-3 text-ink-soft">
                <span>Đã mua</span>
                <span className="tabular-nums">{money(list.boughtTotal)}</span>
              </p>
            )}
            <p className="mt-1.5 text-sm text-ink-soft">
              Tiền ở đây tính theo lượng phải mua, đã làm tròn lên theo bó, gói, 100g, nên cao hơn giá món ở Thực đơn. Giá là ước lượng, bấm vào tên để sửa.
            </p>
          </div>
        )}

        {list.groups.map(({ aisle, lines }) => (
          <section key={aisle} aria-labelledby={`quay-${aisle}`}>
            <h2 id={`quay-${aisle}`} className="mb-1.5 text-lg font-semibold">{AISLE_LABEL[aisle]}</h2>
            <ul className="card divide-y divide-line">
              {lines.map((line) => (
                <Line
                  key={`${line.id}-${line.status}`} line={line}
                  onToggle={() => tick(line)}
                  onOpen={() => setSheet(catalog.ingredients.get(line.id)!)}
                  onGone={() => removeFridge(line.id)}
                />
              ))}
            </ul>
          </section>
        ))}

        <section aria-labelledby="mua-them">
          <h2 id="mua-them" className="mb-1.5 text-lg font-semibold">Mua thêm</h2>
          {manual.length > 0 && (
            <ul className="card mb-2 divide-y divide-line">
              {manual.map(({ id, name, done }) => (
                <li key={id} className="flex items-center pr-1">
                  <Tick checked={done} label={name} onClick={() => toggleManual(id)} />
                  <span className={`min-w-0 flex-1 ${done ? 'text-ink-soft line-through' : ''}`}>{name}</span>
                  <button type="button" className="btn btn-quiet w-11 px-0" aria-label={`Bỏ ${name}`} onClick={() => removeManual(id)}><CloseIcon size={18} /></button>
                </li>
              ))}
            </ul>
          )}
          <form className="flex gap-2" onSubmit={add}>
            <input className="input" aria-label="Thêm thứ khác cần mua" placeholder="Ví dụ: giấy bạc" value={extra} onChange={(e) => setExtra(e.target.value)} />
            <button type="submit" className="btn btn-soft">Thêm</button>
          </form>
        </section>

        {anyDone && (
          <button type="button" className="btn btn-quiet btn-small -ml-3" onClick={() => { clearBought(); showToast({ text: 'Đã dọn mục đã mua. Đồ vẫn ở trong tủ lạnh' }) }}>
            Dọn mục đã mua
          </button>
        )}
      </div>

      {sheet && <IngredientSheet ingredient={sheet} onClose={() => setSheet(null)} />}
      {plainText !== null && (
        <Sheet title="Danh sách đi chợ" onClose={() => setPlainText(null)}>
          <p className="mb-2">Trình duyệt không cho chép tự động. Hãy chọn hết rồi chép.</p>
          <textarea readOnly rows={14} className="input py-2.5" value={plainText} aria-label="Danh sách dạng chữ" onFocus={(e) => e.target.select()} />
        </Sheet>
      )}
    </Page>
  )
}

function Line({ line, onToggle, onOpen, onGone }: { line: ShopLine; onToggle: () => void; onOpen: () => void; onGone: () => void }) {
  const { name, status, cost, units } = line
  const done = status === 'da-mua'
  return (
    <li className="flex min-h-13 items-center pr-3">
      <Tick checked={done} label={name} onClick={onToggle} />
      <button type="button" className={`min-w-0 flex-1 py-2 text-left hover:underline ${done ? 'text-ink-soft line-through' : ''}`} onClick={onOpen}>
        {name}
        {status === 'kiem-lai' && <span className="block text-sm text-notice-ink">đã có, kiểm lại</span>}
      </button>
      {status === 'kiem-lai' ? (
        <button type="button" className="btn btn-quiet btn-small -mr-2" aria-label={`${name} hết rồi`} onClick={onGone}>Hết rồi</button>
      ) : (
        <span className={`shrink-0 text-right leading-snug ${done ? 'text-ink-soft' : ''}`}>
          <span className="block font-semibold">{units === 0 ? 'còn đủ' : unitText(line)}</span>
          {units > 0 && <span className="block text-sm text-ink-soft tabular-nums">{money(cost)}</span>}
        </span>
      )}
    </li>
  )
}

/** Ô đánh dấu to, bấm được bằng ngón cái khi tay kia đang xách đồ. */
function Tick({ checked, label, onClick }: { checked: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={onClick} className="flex size-13 shrink-0 items-center justify-center">
      <span className={`flex size-6 items-center justify-center rounded-md border-2 ${checked ? 'border-ok bg-ok text-white' : 'border-line-strong bg-white'}`}>
        {checked && <CheckIcon size={16} />}
      </span>
    </button>
  )
}
