import { evaluateDay } from '../../domain/day'
import { nutrientMeters, type NutrientMeter } from '../../domain/meters'
import { Meter } from '../common'
import { AlertIcon, CheckIcon } from '../icons'
import type { Model } from '../model'
import { Sheet } from '../Sheet'
import { dayTitle } from './DayCard'

const VERDICT_STYLE: Record<NutrientMeter['state'], string> = { ok: 'text-ok-ink', notice: 'text-notice-ink', over: 'text-over-ink' }

export function NutritionSheet({ date, model: { app, dayContext }, onClose }: { date: string; model: Model; onClose: () => void }) {
  const { targets } = dayContext
  const day = app.plan[date]
  if (!day || !targets) return null
  return (
    <Sheet title={`Dinh dưỡng ${dayTitle(date)}`} onClose={onClose}>
      <p className="mb-4 text-sm text-ink-soft">Vùng đậm trên thanh là khoảng nên đạt.</p>
      <ul className="space-y-4">
        {nutrientMeters(evaluateDay(day, dayContext), targets).map((meter) => {
          const Icon = meter.state === 'ok' ? CheckIcon : AlertIcon
          return (
            <li key={meter.key}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{meter.label}</span>
                <span className={`flex items-center gap-1 text-sm ${VERDICT_STYLE[meter.state]}`}>
                  <Icon size={15} />
                  {meter.verdict}
                </span>
              </p>
              <Meter meter={meter} />
              <p className="mt-0.5 flex justify-between gap-3 text-sm">
                <span>{meter.text}</span>
                <span className="text-ink-soft">nên {meter.aim}</span>
              </p>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
