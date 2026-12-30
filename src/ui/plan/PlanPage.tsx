import { useEffect, useMemo, useState } from 'react'
import { addDays, dateRange, dayLabel, defaultStart, shortDate } from '../../domain/dates'
import { emptyDay, evaluateDay } from '../../domain/day'
import { roughMoney, num } from '../../domain/format'
import { MAIN_SLOTS, type DayPlan, type MealSlot } from '../../domain/types'
import { dayConcerns, defaultWindow, replaceSummary, weekSummary } from '../../domain/week'
import { useApp } from '../../store/store'
import { Disclaimer, Empty } from '../common'
import { LeftIcon, RightIcon } from '../icons'
import { useModel, type Model } from '../model'
import { Page } from '../Page'
import { PlanCheck, planWarning } from '../PlanCheck'
import { href, isReturning } from '../router'
import { Sheet } from '../Sheet'
import { showToast } from '../toast'
import { AddDishSheet } from './AddDishSheet'
import { DayCard } from './DayCard'
import { NutritionSheet } from './NutritionSheet'
import { SwapSheet } from './SwapSheet'

export type PlanDialog =
  | { kind: 'tao-lai' }
  | { kind: 'dinh-duong'; date: string }
  | { kind: 'them'; date: string; slot: MealSlot }
  | { kind: 'doi'; date: string; slot: MealSlot; index: number }

const DAYS = 7
/** Tuần xem lần trước, để mở một món rồi quay lại vẫn đúng tuần đó. */
let lastStart: string | null = null

export function PlanPage() {
  const model = useModel()
  const { app, today, profile, block, dayContext } = model
  const { plan } = app
  const [start, setStart] = useState(() => (isReturning() && lastStart) || defaultWindow(plan, today))
  const [dialog, setDialog] = useState<PlanDialog | null>(null)
  const dates = useMemo(() => dateRange(start, DAYS), [start])
  const summary = weekSummary(plan, dates, dayContext)
  const canCreate = profile !== null && block === null

  useEffect(() => {
    lastStart = start
  }, [start])

  // Mở app giữa tuần thì đưa hôm nay lên đầu màn hình. Có điều phải báo thì ở lại đầu trang, vì lời báo nằm ở đó.
  useEffect(() => {
    if (!isReturning() && dates.indexOf(today) > 0 && plan[today] && !planWarning(model)) document.getElementById(`ngay-${today}`)?.scrollIntoView()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function create(from: string) {
    app.generateWeek(from)
    setStart(from)
    setDialog(null)
    window.scrollTo(0, 0)
    const after = useApp.getState().plan
    const blank = dateRange(from, DAYS).reduce((sum, date) => sum + MAIN_SLOTS.filter((slot) => after[date]?.[slot].items.length === 0).length, 0)
    const total = DAYS * MAIN_SLOTS.length
    showToast({ text: blank === 0 ? `Đã lên đủ ${total} bữa chính` : `Lên được ${total - blank}/${total} bữa chính. Bữa để trống có ghi lý do` })
  }

  function cook(date: string, slot: MealSlot) {
    const before = plan[date]?.[slot].cooked
    app.toggleCooked(date, slot)
    const taken = before ?? useApp.getState().plan[date]?.[slot].cooked ?? {}
    const moved = Object.keys(taken).length > 0
    showToast({
      text: before
        ? moved ? 'Đã trả nguyên liệu về tủ lạnh' : 'Đã bỏ dấu đã nấu'
        : moved ? 'Đã trừ nguyên liệu trong tủ lạnh' : 'Đã đánh dấu đã nấu. Tủ lạnh không có gì để trừ',
      action: { label: 'Hoàn tác', run: () => useApp.getState().toggleCooked(date, slot) },
    })
  }

  return (
    <Page title="Thực đơn">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center">
            <button type="button" className="btn btn-quiet -ml-2 w-11 px-0" aria-label="7 ngày trước" onClick={() => setStart(addDays(start, -DAYS))}><LeftIcon /></button>
            <span className="min-w-28 text-center text-lg font-semibold">{shortDate(start)} – {shortDate(dates.at(-1)!)}</span>
            <button type="button" className="btn btn-quiet w-11 px-0" aria-label="7 ngày sau" onClick={() => setStart(addDays(start, DAYS))}><RightIcon /></button>
          </div>
          {summary.days > 0 && canCreate && (
            <button type="button" className="btn btn-soft btn-small ml-auto lg:order-last" onClick={() => setDialog({ kind: 'tao-lai' })}>Tạo lại</button>
          )}
          {summary.days > 0 && (
            <p className="w-full lg:w-auto">
              {summary.days} ngày: <strong className="font-semibold">{roughMoney(summary.cost)}</strong> theo lượng dùng
              {summary.avgKcal !== null && <> · trung bình {num(summary.avgKcal, 0)} kcal/ngày</>}
            </p>
          )}
        </div>
        <Disclaimer />

        <PlanCheck model={model} onRecreate={() => setDialog({ kind: 'tao-lai' })} reasonShown={summary.days === 0} />

        {summary.days === 0 && <StartPanel model={model} onCreate={create} />}

        {summary.days > 0 && <DayStrip dates={dates} model={model} />}
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dates.map((date) => {
            const day = plan[date]
            if (!day && (summary.days === 0 || date < today)) return null
            return <DayCard key={date} date={date} day={day ?? emptyDay()} model={model} open={setDialog} onCook={cook} />
          })}
        </div>
      </div>

      {dialog?.kind === 'tao-lai' && <ReplaceSheet model={model} onCreate={create} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'dinh-duong' && <NutritionSheet date={dialog.date} model={model} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'them' && <AddDishSheet {...dialog} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'doi' && <SwapSheet {...dialog} onClose={() => setDialog(null)} />}
    </Page>
  )
}

/** Điều đáng để ý nhất của một ngày, để thấy ngay trên dải ngày mà không phải cuộn. */
function dayFlag(day: DayPlan, model: Model): { text: string; color: string } | null {
  const report = evaluateDay(day, model.dayContext)
  if (report.hard.some((issue) => issue.key !== 'mon')) return { text: 'vượt giới hạn', color: 'bg-over' }
  if (dayConcerns(day, model, model.dayContext).dishes > 0) return { text: 'có món không hợp', color: 'bg-over' }
  return report.soft.length > 0 ? { text: 'có điều cần lưu ý', color: 'bg-notice' } : null
}

/** Bảy ngày thu nhỏ để nhảy nhanh, dính ở đầu màn hình khi cuộn. */
function DayStrip({ dates, model }: { dates: string[]; model: Model }) {
  const { app, today } = model
  return (
    <div role="toolbar" aria-label="Đi tới ngày" className="sticky top-0 z-10 -mx-4 grid grid-cols-7 gap-1 border-b border-line bg-porcelain px-3 py-2 sm:-mx-6 sm:px-6 md:hidden">
      {dates.map((date) => {
        const day = app.plan[date]
        const flag = day && dayFlag(day, model)
        const weekday = dayLabel(date).replace('Thứ ', 'T').replace('Chủ nhật', 'CN')
        return (
          <button
            key={date} type="button" disabled={!day} aria-label={`${dayLabel(date)}, ${shortDate(date)}${flag ? `, ${flag.text}` : ''}`}
            onClick={() => document.getElementById(`ngay-${date}`)?.scrollIntoView({ behavior: 'smooth' })}
            className={`relative flex flex-col items-center rounded-control py-1 leading-tight disabled:text-ink-soft/60 ${date === today ? 'bg-cobalt text-white' : 'hover:bg-cobalt-wash'}`}
          >
            <span className="text-[13px]">{weekday}</span>
            <span className="font-semibold tabular-nums">{shortDate(date).split('/')[0]}</span>
            <span className={`mt-0.5 h-1 w-4 rounded-full ${!day ? 'bg-transparent' : flag ? `${flag.color} ${date === today ? 'ring-[1.5px] ring-white' : ''}` : date === today ? 'bg-white' : 'bg-cobalt'}`} />
          </button>
        )
      })}
    </div>
  )
}

/** Ngày bắt đầu đang chọn. Để màn hình mở tới khi ngày đó qua mất thì quay về mặc định. */
function useStart(today: string): [string, (date: string) => void] {
  const [picked, setPicked] = useState<string | null>(null)
  return [picked !== null && picked >= today ? picked : defaultStart(new Date()), setPicked]
}

/** Chọn ngày bắt đầu: hôm nay và 7 ngày tới. */
function StartSelect({ value, onChange, today }: { value: string; onChange: (date: string) => void; today: string }) {
  const name = (date: string) => (date === today ? 'Hôm nay' : date === addDays(today, 1) ? 'Ngày mai' : dayLabel(date))
  return (
    <label className="block text-left">
      <span className="mb-1 block text-[15px] font-semibold">Bắt đầu từ</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {dateRange(today, 8).map((date) => <option key={date} value={date}>{name(date)}, {shortDate(date)}</option>)}
      </select>
    </label>
  )
}

function StartPanel({ model: { app, today, profile, block }, onCreate }: { model: Model; onCreate: (start: string) => void }) {
  const [start, setStart] = useStart(today)
  const { replaced } = replaceSummary(app.plan, start)

  if (!profile) {
    return (
      <Empty title="App cần biết về bạn trước">
        <p>Tuổi, thể trạng, bệnh và mục tiêu quyết định bạn nên ăn gì, bao nhiêu.</p>
        <a href={href('ho-so')} className="btn btn-primary">Nhập hồ sơ</a>
      </Empty>
    )
  }
  if (block) {
    return (
      <Empty title="App không tự lên thực đơn cho bạn">
        <p>{block}</p>
        <a href={href('mon-an')} className="btn btn-soft">Xem món ăn</a>
      </Empty>
    )
  }
  return (
    <Empty title="Chưa có thực đơn cho những ngày này">
      <p>App lên 7 ngày, mỗi ngày 3 bữa chính, hợp với hồ sơ của bạn và dùng đồ có trong tủ lạnh trước.</p>
      <div className="mx-auto max-w-72 space-y-3">
        <StartSelect value={start} onChange={setStart} today={today} />
        {replaced > 0 && <p className="text-sm text-notice-ink">Sẽ thay {replaced} bữa chưa nấu đã có từ ngày này trở đi.</p>}
        <CreateButton label="Tạo thực đơn tuần" onCreate={() => onCreate(start)} />
      </div>
    </Empty>
  )
}

function ReplaceSheet({ model: { app, today }, onCreate, onClose }: { model: Model; onCreate: (start: string) => void; onClose: () => void }) {
  const [start, setStart] = useStart(today)
  const { replaced, kept } = replaceSummary(app.plan, start)
  return (
    <Sheet
      title="Tạo lại thực đơn"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-soft" onClick={onClose}>Để nguyên</button>
          <CreateButton label="Thay thực đơn" onCreate={() => onCreate(start)} />
        </>
      }
    >
      <div className="space-y-4">
        <StartSelect value={start} onChange={setStart} today={today} />
        <p>
          App thay {replaced} bữa chưa nấu từ {shortDate(start)} trở đi bằng thực đơn 7 ngày mới
          {kept > 0 && <>, và giữ nguyên {kept} bữa đã nấu</>}. Những ngày trước đó không đổi.
        </p>
      </div>
    </Sheet>
  )
}

function CreateButton({ label, onCreate }: { label: string; onCreate: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button" className="btn btn-primary w-full" disabled={busy}
      onClick={() => {
        setBusy(true)
        // Nhường một nhịp để nút kịp đổi chữ trước khi máy bận tính.
        setTimeout(() => {
          onCreate()
          setBusy(false)
        }, 20)
      }}
    >
      {busy ? 'Đang lên thực đơn…' : label}
    </button>
  )
}
