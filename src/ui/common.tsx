import { useId, type ReactNode } from 'react'
import { num } from '../domain/format'
import type { NutrientMeter } from '../domain/meters'
import type { Suitability } from '../domain/suitability'
import type { NutrientKey, Nutrients, Recipe } from '../domain/types'
import { portionText } from '../domain/units'
import { PORTION_RANGE } from '../store/store'
import { AlertIcon, CheckIcon, InfoIcon, MinusIcon, PlusIcon } from './icons'

export function Disclaimer() {
  return <p className="text-sm text-ink-soft">Thông tin tham khảo, không thay chỉ định của bác sĩ.</p>
}

const NOTE_STYLE = {
  info: { box: 'bg-cobalt-wash text-ink', Icon: InfoIcon },
  notice: { box: 'bg-notice-wash text-notice-ink', Icon: AlertIcon },
  over: { box: 'bg-over-wash text-over-ink', Icon: AlertIcon },
}

export function Note({ tone = 'info', children, role }: { tone?: keyof typeof NOTE_STYLE; children: ReactNode; role?: 'alert' }) {
  const { box, Icon } = NOTE_STYLE[tone]
  return (
    <div role={role} className={`flex gap-2.5 rounded-control px-3.5 py-3 text-[15px] ${box}`}>
      <Icon size={19} className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-2">{children}</div>
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card rim space-y-3 px-5 py-7 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children}
    </div>
  )
}

/** Một dòng ngắn: vì sao món không hợp, hoặc thiếu dữ liệu gì. */
export function FitLabel({ fit }: { fit: Suitability }) {
  const { reasons, missing, unsure } = fit
  const text =
    reasons.length > 0 ? reasons.join('. ')
    : unsure.length > 0 ? `Thiếu dữ liệu của ${unsure.join(', ')}, app chưa xét được món này`
    : missing.length > 0 ? `Thiếu dữ liệu của ${missing.join(', ')}, app không tự chọn món này`
    : null
  if (!text) return null
  return (
    <span className={`flex gap-1.5 text-sm ${fit.ok ? 'text-notice-ink' : 'text-over-ink'}`}>
      <AlertIcon size={16} className="mt-0.5" />
      <span className="min-w-0">{text}</span>
    </span>
  )
}

/** Bản đầy đủ của `FitLabel`, cho chỗ người dùng sắp quyết định có ăn món này không. */
export function FitNotes({ fit: { reasons, missing, unsure, byShare } }: { fit: Suitability }) {
  return (
    <>
      {reasons.length > 0 && (
        <Note tone="over">
          {reasons.map((reason) => <p key={reason}>{reason}.</p>)}
          {byShare && <p className="text-sm">Mốc 40% là quy ước của app để chừa phần cho các bữa khác trong ngày, không phải ngưỡng y khoa.</p>}
        </Note>
      )}
      {missing.length > 0 && (
        <Note tone="notice">
          {unsure.length > 0
            ? `Thiếu dữ liệu của ${unsure.join(', ')}, nên app chưa xét được món này có hợp với bạn không và không tự chọn vào thực đơn.`
            : `Thiếu dữ liệu của ${missing.join(', ')}, nên app không tự chọn món này vào thực đơn.`}
        </Note>
      )}
    </>
  )
}

export function Good({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ok-wash px-2.5 py-0.5 text-sm text-ok-ink">
      <CheckIcon size={14} />
      {children}
    </span>
  )
}

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  /** Chữ đứng sau ô, ví dụ "cm". */
  suffix?: string
  numeric?: boolean
  placeholder?: string
  multiline?: boolean
}

export function Field({ label, value, onChange, error, hint, suffix, numeric, placeholder, multiline }: FieldProps) {
  const id = useId()
  const note = error ?? hint
  const shared = {
    id, value, placeholder, className: 'input',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': note ? `${id}-note` : undefined,
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[15px] font-semibold">
        {label}
      </label>
      {multiline ? (
        <textarea {...shared} rows={6} className="input py-2.5" onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="flex items-center gap-2">
          <input {...shared} type="text" inputMode={numeric ? 'decimal' : 'text'} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
          {suffix && <span className="shrink-0 text-[15px] text-ink-soft">{suffix}</span>}
        </div>
      )}
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  )
}

export function FieldNote({ id, error, hint }: { id?: string; error?: string; hint?: string }) {
  if (!error && !hint) return null
  return (
    <p id={id} className={`mt-1 text-sm ${error ? 'text-over-ink' : 'text-ink-soft'}`}>
      {error ?? hint}
    </p>
  )
}

interface Option<T extends string> {
  value: T
  label: string
  detail?: string
  disabled?: boolean
}

interface ChoiceProps<T extends string> {
  legend: string
  options: Option<T>[]
  value: T | ''
  onChange: (value: T) => void
  error?: string
  /** Các lựa chọn có giải thích thì xếp dọc. */
  stacked?: boolean
}

/** Chọn một. */
export function Choice<T extends string>({ legend, options, value, onChange, error, stacked }: ChoiceProps<T>) {
  const name = useId()
  return (
    <fieldset aria-describedby={error ? `${name}-note` : undefined}>
      <legend className="mb-1.5 text-[15px] font-semibold">{legend}</legend>
      <div className={stacked ? 'grid gap-2' : 'flex flex-wrap gap-2'}>
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 items-center gap-2.5 rounded-control border border-line-strong bg-white px-3.5 py-2 has-checked:border-cobalt has-checked:bg-cobalt-wash has-disabled:cursor-default has-disabled:border-line has-disabled:text-ink-soft"
          >
            <input
              type="radio" name={name} value={option.value} checked={option.value === value} disabled={option.disabled}
              onChange={() => onChange(option.value)} className="size-4.5 shrink-0 accent-cobalt"
            />
            <span className="min-w-0">
              {option.label}
              {option.detail && <span className="block text-sm text-ink-soft">{option.detail}</span>}
            </span>
          </label>
        ))}
      </div>
      <FieldNote id={`${name}-note`} error={error} />
    </fieldset>
  )
}

/** Chọn nhiều. */
export function Checks<T extends string>({ legend, options, values, onChange, error, hint }: { legend: string; options: Option<T>[]; values: T[]; onChange: (values: T[]) => void; error?: string; hint?: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value, label }) => (
          <label key={value} className="flex min-h-11 items-center gap-2.5 rounded-control border border-line-strong bg-white px-3.5 has-checked:border-cobalt has-checked:bg-cobalt-wash">
            <input
              type="checkbox" checked={values.includes(value)} className="size-4.5 shrink-0 accent-cobalt"
              onChange={(e) => onChange(e.target.checked ? [...values, value] : values.filter((v) => v !== value))}
            />
            {label}
          </label>
        ))}
      </div>
      <FieldNote error={error} hint={hint} />
    </fieldset>
  )
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 py-1">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} className="mt-0.5 size-5 shrink-0 accent-cobalt" />
      <span className="min-w-0">
        {label}
        {hint && <span className="block text-sm text-ink-soft">{hint}</span>}
      </span>
    </label>
  )
}

const STEP = 0.25

export function PortionStepper({ recipe, portion, onChange }: { recipe: Recipe; portion: number; onChange: (portion: number) => void }) {
  const unit = recipe.serving ?? 'phần'
  return (
    <div role="group" aria-label="Số phần" className="inline-flex items-center rounded-control bg-cobalt-wash text-cobalt">
      <button type="button" className="btn w-11 px-0" aria-label={`Bớt ¼ ${unit}`} disabled={portion <= PORTION_RANGE.min} onClick={() => onChange(portion - STEP)}>
        <MinusIcon />
      </button>
      <output className="min-w-20 text-center font-semibold text-ink">{portionText(recipe, portion)}</output>
      <button type="button" className="btn w-11 px-0" aria-label={`Thêm ¼ ${unit}`} disabled={portion >= PORTION_RANGE.max} onClick={() => onChange(portion + STEP)}>
        <PlusIcon />
      </button>
    </div>
  )
}

const NUTRITION_ROWS: [NutrientKey, string, string][] = [
  ['kcal', 'Năng lượng', 'kcal'], ['protein', 'Đạm', 'g'], ['carb', 'Tinh bột đường', 'g'], ['sugar', 'trong đó đường', 'g'],
  ['fat', 'Chất béo', 'g'], ['satFat', 'trong đó béo bão hoà', 'g'], ['fiber', 'Chất xơ', 'g'], ['sodium', 'Muối (natri)', 'mg'],
]

export function NutritionTable({ values }: { values: Nutrients }) {
  return (
    <table className="w-full">
      <tbody>
        {NUTRITION_ROWS.map(([key, label, unit]) => (
          <tr key={key} className="border-b border-line last:border-0">
            <th scope="row" className={`py-1.5 text-left font-normal ${label.startsWith('trong đó') ? 'pl-4 text-ink-soft' : ''}`}>{label}</th>
            <td className="py-1.5 text-right tabular-nums">{num(values[key], values[key] < 10 ? 1 : 0)} {unit}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const METER_FILL = { ok: 'bg-cobalt', notice: 'bg-notice', over: 'bg-over' }

/** Thước đo: vùng đậm hơn trên nền là khoảng nên đạt, thanh bên trong là lượng thực tế. */
export function Meter({ meter: { label, text, aim, verdict, state, fill, zone } }: { meter: NutrientMeter }) {
  return (
    <div
      role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fill * 100)} aria-valuetext={`${text}, nên ${aim}. ${verdict}`}
      className="relative h-3 overflow-hidden rounded-full bg-[#edf2fb]"
    >
      <div className="absolute inset-y-0 bg-[#c5d4f0]" style={{ left: `${zone[0] * 100}%`, right: `${(1 - zone[1]) * 100}%` }} />
      <div className={`absolute top-[3px] left-0 h-1.5 rounded-r-full ${METER_FILL[state]}`} style={{ width: `${fill * 100}%` }} />
    </div>
  )
}
