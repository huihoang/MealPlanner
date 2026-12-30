import { memo, type ReactNode } from 'react'
import { makeRng } from '../../domain/rng'
import type { Catalog, Recipe } from '../../domain/types'
import { plateLook, type Look, type Shape } from './looks'

const COBALT = '#1E3F9E'
/** Góc vàng: rải đều các miếng mà không thành hàng lối. */
const GOLDEN_ANGLE = 137.5
const WELL = 32

function hash(text: string): number {
  let value = 7
  for (const char of text) value = (value * 31 + char.codePointAt(0)!) | 0
  return value >>> 0
}

const line = (ink: string, width = 1.2) => ({ stroke: ink, strokeWidth: width, fill: 'none', strokeLinecap: 'round' as const })

/** Mỗi hình vẽ quanh gốc toạ độ, bán kính khoảng 10. */
const PIECE: Record<Exclude<Shape, 'noodles' | 'grains' | 'cream'>, (look: Look) => ReactNode> = {
  leaf: ({ fill, ink }) => (
    <>
      <path d="M0-13C9-7 9 6 0 13-9 6-9-7 0-13Z" fill={fill} />
      <path d="M0-9V12M0-3l4-4M0-3l-4-4M0 4l4-4M0 4l-4-4" {...line(ink)} />
    </>
  ),
  slab: ({ fill, ink }) => (
    <>
      <rect x="-12" y="-8" width="24" height="16" rx="5.5" fill={fill} />
      <path d="M-7-3Q0-6 7-3M-7 3Q0 0 7 3" {...line(ink, 1.6)} />
    </>
  ),
  cube: ({ fill, ink }) => (
    <>
      <rect x="-8" y="-8" width="16" height="16" rx="2.6" fill={fill} />
      <path d="M-8 4V-5.4A2.6 2.6 0 0 1-5.4-8H4" {...line(ink, 1.4)} />
    </>
  ),
  slice: ({ fill, ink }) => (
    <>
      <circle r="9.5" fill={fill} stroke={ink} strokeWidth="1.8" />
      <path d="M0-4.5V-2M0 4.5V2M-4.5 0H-2M4.5 0H2" {...line(ink, 1.5)} />
    </>
  ),
  citrus: ({ fill, ink }) => (
    <>
      <circle r="10" fill={fill} />
      <path d="M0-8V8M-7-4 7 4M-7 4 7-4" {...line(ink, 1.5)} />
    </>
  ),
  ring: ({ fill, ink }) => (
    <>
      <circle r="8" fill="none" stroke={ink} strokeWidth="6" />
      <circle r="8" fill="none" stroke={fill} strokeWidth="4.2" />
    </>
  ),
  stick: ({ fill, ink }) => (
    <>
      <rect x="-13" y="-3" width="26" height="6" rx="3" fill={fill} />
      <path d="M-9 0H7" {...line(ink, 1)} />
    </>
  ),
  ball: ({ fill, ink }) => (
    <>
      <circle r="5.8" fill={fill} />
      <path d="M-2.6-2.4Q0-4.4 2.6-2.4" {...line(ink, 1.1)} />
    </>
  ),
  floret: ({ fill, ink }) => (
    <>
      <path d="M-2.4 2H2.4L3.4 11H-3.4Z" fill={ink} opacity=".55" />
      <circle cx="-5.4" cy="0" r="5.4" fill={fill} />
      <circle cx="5.4" cy="0" r="5.4" fill={fill} />
      <circle cy="-5" r="6.2" fill={fill} />
      <path d="M-6-1h.1M5-1h.1M0-6h.1M-2 1h.1M3-4h.1" {...line(ink, 1.8)} />
    </>
  ),
  egg: ({ fill, ink }) => (
    <>
      <path d="M-13 1C-14-9-5-13 3-12 12-11 15-3 12 5 9 12 0 13-6 11-11 9-13 6-13 1Z" fill={fill} stroke="#DCE3EC" strokeWidth="1" />
      <circle cx="0" cy="-.5" r="5.8" fill={ink} />
    </>
  ),
  fish: ({ fill, ink }) => (
    <>
      <path d="M-27 0C-18-13 4-14 17-3L28-11C25-4 25 4 28 11L17 3C4 14-18 13-27 0Z" fill={fill} />
      <path d="M-13-8Q-8 0-13 8M-4-5q3 5 0 10M4-5q3 5 0 10M12-3q2 3 0 6" {...line(ink, 1.5)} />
      <circle cx="-19.5" cy="-2" r="1.7" fill="#14285E" />
    </>
  ),
  shrimp: ({ fill, ink }) => (
    <>
      <path d="M-8 7A10 10 0 1 1 8 6" stroke={fill} strokeWidth="6.5" fill="none" strokeLinecap="round" />
      <path d="M-9.5-2-4.6-.6M-5-8.4-2.6-4M3-9 1.6-4.4M9-3 4.6-1.4" {...line(ink, 1.3)} />
    </>
  ),
  mushroom: ({ fill, ink }) => (
    <>
      <rect x="-3" y="-1" width="6" height="11" rx="2.4" fill="#F6EEDD" stroke={ink} strokeWidth=".8" />
      <path d="M-11 0C-11-13 11-13 11 0Z" fill={fill} />
      <path d="M-5-4.6h.1M1-6.6h.1M5.6-3.4h.1" {...line(ink, 1.9)} />
    </>
  ),
  bread: ({ fill, ink }) => (
    <>
      <path d="M-26 1C-26-9-16-11 0-11S26-9 26 1 16 10 0 10-26 10-26 1Z" fill={fill} />
      <path d="M-15-5l6 9M-4-6l6 10M7-6l6 9" {...line(ink, 2)} />
    </>
  ),
}

/** Hình lớn chỉ cần một miếng, hình nhỏ thì nhiều. */
const COUNT: Partial<Record<Shape, number>> = { fish: 1, bread: 1, egg: 1, ball: 6, slab: 3, floret: 3, stick: 4 }

function Base({ look, rng }: { look: Look; rng: () => number }) {
  const { shape, fill, ink } = look
  if (shape === 'cream') {
    return (
      <>
        <circle cx="50" cy="50" r="39" fill={fill} />
        <path d="M30 46Q40 36 50 46T70 46M34 60Q42 52 50 60T66 60" {...line(ink, 1.6)} />
      </>
    )
  }
  if (shape === 'noodles') {
    return (
      <g>
        {Array.from({ length: 7 }, (_, i) => {
          const y = 28 + i * 7.4
          const bend = 5 + rng() * 5
          const d = `M22 ${y}q14 ${-bend} 28 0t28 0`
          return (
            <g key={i}>
              <path d={d} {...line(ink, 6.6)} />
              <path d={d} {...line(fill, 5)} />
            </g>
          )
        })}
      </g>
    )
  }
  return (
    <>
      <circle cx="50" cy="50" r="28" fill={fill} stroke={ink} strokeWidth=".8" />
      {Array.from({ length: 26 }, (_, i) => {
        const radius = 25 * Math.sqrt((i + 0.5) / 26)
        const angle = ((i * GOLDEN_ANGLE + rng() * 20) * Math.PI) / 180
        return (
          <path
            key={i}
            d="M-2 0H2"
            transform={`translate(${(50 + radius * Math.cos(angle)).toFixed(1)} ${(50 + radius * Math.sin(angle)).toFixed(1)}) rotate(${Math.round(rng() * 180)})`}
            {...line(ink, 1.7)}
          />
        )
      })}
    </>
  )
}

function Toppings({ looks, spread, rng }: { looks: Look[]; spread: number; rng: () => number }) {
  const pieces = looks.flatMap((look, rank) => {
    const usual = COUNT[look.shape] ?? 4
    const count = looks.length === 1 ? usual + (usual === 1 ? 0 : 2) : rank === 0 ? usual : Math.max(1, usual - 1)
    return Array.from({ length: count }, () => look)
  })
  // Hình lớn vẽ trước và nằm giữa, các miếng nhỏ rải quanh.
  const big = pieces.filter((look) => look.shape === 'fish' || look.shape === 'bread').slice(0, 1)
  const small = pieces.filter((look) => look.shape !== 'fish' && look.shape !== 'bread')
  const start = rng() * 360
  const scale = small.length === 1 ? 1.8 : small.length <= 5 ? 1.25 : small.length <= 7 ? 1.1 : 1
  return (
    <>
      {big.map((look) => (
        <g key="big" transform={`translate(50 50) rotate(${Math.round(-24 + rng() * 16)})`}>
          {PIECE[look.shape as keyof typeof PIECE](look)}
        </g>
      ))}
      {small.map((look, i) => {
        const inner = big.length > 0 ? 0.62 : 0
        const alone = small.length === 1 && big.length === 0
        const radius = alone ? 0 : spread * Math.sqrt(inner + (1 - inner) * ((i + 0.5) / small.length))
        const angle = ((start + i * GOLDEN_ANGLE) * Math.PI) / 180
        const x = 50 + radius * Math.cos(angle)
        const y = 50 + radius * Math.sin(angle)
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(rng() * 70 - 35)}) scale(${scale})`}>
            {PIECE[look.shape as keyof typeof PIECE](look)}
          </g>
        )
      })}
    </>
  )
}

/** Hoa văn men lam chạy quanh vành: chấm giữa hai đường kẻ, bản lớn thêm cánh hoa. */
function Rim({ vessel, detail }: { vessel: 'plate' | 'bowl'; detail: boolean }) {
  if (vessel === 'bowl') {
    return (
      <>
        <circle cx="50" cy="50" r="48" fill="#FFFFFF" stroke={COBALT} strokeWidth="2.6" />
        <circle cx="50" cy="50" r="44.4" fill="none" stroke={COBALT} strokeWidth="2" strokeDasharray="0 4.65" strokeLinecap="round" />
        <circle cx="50" cy="50" r="41" fill="#E9EFF7" stroke={COBALT} strokeWidth="1" />
      </>
    )
  }
  return (
    <>
      <circle cx="50" cy="50" r="48" fill="#FFFFFF" stroke={COBALT} strokeWidth="1.8" />
      <circle cx="50" cy="50" r="45.2" fill="none" stroke={COBALT} strokeWidth=".7" />
      {detail ? (
        Array.from({ length: 18 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 20} 50 50)`} fill={COBALT}>
            <path d="M50 6.4C52.4 8.2 52.4 11 50 13 47.6 11 47.6 8.2 50 6.4Z" />
            <path d="M46.6 9.4c-1.6-.4-2.8.4-3.2 1.8 1.6.5 2.8-.3 3.2-1.8ZM53.4 9.4c1.6-.4 2.8.4 3.2 1.8-1.6.5-2.8-.3-3.2-1.8Z" />
          </g>
        ))
      ) : (
        <circle cx="50" cy="50" r="41.4" fill="none" stroke={COBALT} strokeWidth="2.6" strokeDasharray="0 6.5" strokeLinecap="round" />
      )}
      <circle cx="50" cy="50" r="37.6" fill="#EEF3F9" stroke={COBALT} strokeWidth=".9" />
    </>
  )
}

interface Props {
  recipe: Recipe
  catalog: Catalog
  size: number
}

/** Món ăn vẽ trong đĩa hoặc bát men lam, nhìn từ trên xuống. Hình suy ra từ nguyên liệu chính. */
export const DishPlate = memo(function DishPlate({ recipe, catalog, size }: Props) {
  const { vessel, base, broth, toppings } = plateLook(recipe, catalog)
  const rng = makeRng(hash(recipe.id))
  const spread = vessel === 'bowl' ? WELL - 4 : WELL - 7
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="shrink-0">
      <Rim vessel={vessel} detail={size >= 120} />
      {broth && <circle cx="50" cy="50" r="40" fill={broth} />}
      {base && <Base look={base} rng={rng} />}
      <Toppings looks={toppings} spread={spread} rng={rng} />
    </svg>
  )
})
