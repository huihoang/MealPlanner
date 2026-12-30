import { planConcerns } from '../domain/week'
import { Note } from './common'
import type { Model } from './model'
import { href } from './router'
import { showToast } from './toast'

interface Props {
  model: Model
  /** Có ở trang Thực đơn, để tạo lại ngay tại chỗ. Trang khác thì dẫn về Thực đơn. */
  onRecreate?: () => void
  /** Trang đã nêu lý do app không lên thực đơn thì không lặp lại. */
  reasonShown?: boolean
}

/** Những điều phải báo về thực đơn từ hôm nay trở đi, `null` nếu không có gì. */
export function planWarning(model: Model) {
  const concerns = planConcerns(model.app.plan, model.today, model, model.dayContext)
  const any = model.block ? concerns.meals > 0 : concerns.dishes + concerns.days > 0
  return any ? concerns : null
}

/** Báo khi thực đơn đang có không còn đúng với hồ sơ, thường là vì hồ sơ đổi sau khi đã lên thực đơn. */
export function PlanCheck({ model, onRecreate, reasonShown }: Props) {
  const { app, today, block } = model
  const warning = planWarning(model)
  if (!warning) return null
  const { meals, dishes, days } = warning

  if (block) {
    const clear = () => showToast({ text: `Đã bỏ ${meals} bữa chưa nấu`, action: { label: 'Hoàn tác', run: app.clearUpcoming(today) } })
    // Màu vàng: app chưa biết là sai, chỉ là không xét được.
    return (
      <Note tone="notice">
        {!reasonShown && <p>{block}</p>}
        <p>Thực đơn vẫn còn {meals} bữa chưa nấu. App không xét được những bữa này có hợp với bạn không.</p>
        <button type="button" className="btn btn-small bg-white text-notice-ink" onClick={clear}>Bỏ {meals} bữa chưa nấu</button>
      </Note>
    )
  }

  return (
    <Note tone="over">
      {dishes > 0 && <p className="font-semibold">{dishes} món không hợp hồ sơ của bạn</p>}
      {days > 0 && <p className="font-semibold">{days} ngày vượt mức dành cho bệnh của bạn</p>}
      {onRecreate ? (
        <>
          <p>Đổi món ở những chỗ ghi đỏ bên dưới, hoặc tạo lại cả thực đơn.</p>
          <button type="button" className="btn btn-small bg-white text-over-ink" onClick={onRecreate}>Tạo lại thực đơn</button>
        </>
      ) : (
        <>
          <p>Hãy đổi món hoặc tạo lại thực đơn trước khi mua và nấu.</p>
          <a href={href('thuc-don')} className="btn btn-small bg-white text-over-ink">Mở thực đơn</a>
        </>
      )}
    </Note>
  )
}
