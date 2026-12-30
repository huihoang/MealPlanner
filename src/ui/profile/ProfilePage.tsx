import { useState } from 'react'
import { ADULT_AGE } from '../../domain/rules'
import { num } from '../../domain/format'
import { UNKNOWN_INGREDIENT } from '../../domain/nutrition'
import { ALLERGEN_LABEL } from '../../domain/suitability'
import { ageOf } from '../../domain/targets'
import type { Profile } from '../../domain/types'
import { Disclaimer, Note } from '../common'
import { hasDraft } from '../draft'
import { useModel } from '../model'
import { Page } from '../Page'
import { PlanCheck } from '../PlanCheck'
import { href, replace } from '../router'
import { BackupPanel, RestoreBackup } from './BackupPanel'
import { CONDITION_LABEL, GOAL_LABEL } from './labels'
import { PROFILE_DRAFT, ProfileFormView } from './ProfileFormView'

/** Lần đầu mở app thì trang này hiện trước, có thể bỏ qua. */
export function ProfilePage() {
  const model = useModel()
  const { app, targets, block, catalog } = model
  const { profile, welcomed, saveProfile, skipWelcome } = app
  const [asked, setEditing] = useState(() => profile !== null && hasDraft(PROFILE_DRAFT))
  const editing = asked || !profile

  if (editing) {
    return (
      <Page
        title="Hồ sơ của bạn" bare={!welcomed}
        actions={!welcomed && <button type="button" className="btn btn-soft btn-small" onClick={() => { skipWelcome(); replace('thuc-don') }}>Để sau</button>}
      >
        <div className="max-w-xl space-y-5">
          {!welcomed && (
            <>
              <p>Smart Meal Planner lên thực đơn cả tuần, tính tiền, ra danh sách đi chợ và gợi ý món từ đồ có trong tủ lạnh.</p>
              <div className="flex flex-wrap items-center gap-x-1">Vừa đổi máy? <RestoreBackup /></div>
            </>
          )}
          <p>App dùng những điều dưới đây để tính bạn cần ăn bao nhiêu và chọn món hợp với bạn. Dữ liệu chỉ nằm trên máy này.</p>
          <ProfileFormView
            profile={profile}
            onSave={(next) => {
              // Lần đầu, trang này hiện ở mọi địa chỉ. Lưu xong thì ở lại đây để xem mục tiêu.
              if (!welcomed) replace('ho-so')
              saveProfile(next)
              setEditing(false)
              window.scrollTo(0, 0)
            }}
            onCancel={profile ? () => setEditing(false) : undefined}
          />
          <Disclaimer />
          {!profile && welcomed && <BackupPanel />}
        </div>
      </Page>
    )
  }

  return (
    <Page
      title="Hồ sơ của bạn"
      actions={<button type="button" className="btn btn-soft btn-small" onClick={() => setEditing(true)}>Sửa hồ sơ</button>}
    >
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <p>{describe(profile, (id) => catalog.ingredients.get(id)?.name ?? UNKNOWN_INGREDIENT)}</p>
          {block && <Note tone="notice">{block}</Note>}
          <PlanCheck model={model} reasonShown />
          <Reminders profile={profile} />
          {targets && !block && (
            <section className="card rim" aria-labelledby="muc-tieu">
              <h2 id="muc-tieu" className="px-4 pt-4 pb-1 text-lg font-semibold sm:px-5">Mục tiêu mỗi ngày</h2>
              <dl className="divide-y divide-line px-4 pb-2 sm:px-5">
                {targets.notes.map(({ key, label, value, why, source }) => (
                  <div key={key} className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 py-3">
                    <dt className="font-semibold">{label}</dt>
                    <dd className="text-right font-semibold tabular-nums">{value}</dd>
                    <dd className="col-span-2 mt-0.5">{why}</dd>
                    <dd className="col-span-2 mt-0.5 text-sm text-ink-soft">Nguồn: {source}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <Disclaimer />
        </div>
        <div className="space-y-4">
          {!block && <a className="btn btn-primary w-full" href={href('thuc-don')}>Xem thực đơn</a>}
          <BackupPanel />
        </div>
      </div>
    </Page>
  )
}

function describe(profile: Profile, nameOf: (id: string) => string): string {
  const { conditions, goal, vegan, avoidAllergens, avoidIngredients } = profile
  const avoid = [...avoidAllergens.map((a) => ALLERGEN_LABEL[a]), ...avoidIngredients.map((id) => nameOf(id).toLowerCase())]
  return [
    `${profile.sex === 'nam' ? 'Nam' : 'Nữ'}, ${ageOf(profile, new Date())} tuổi, ${num(profile.heightCm)} cm, ${num(profile.weightKg)} kg`,
    conditions.length > 0 ? conditions.map((c) => CONDITION_LABEL[c].toLowerCase()).join(', ') : 'không có bệnh cần theo dõi',
    `mục tiêu ${GOAL_LABEL[goal].toLowerCase()}`,
    ...(vegan ? ['ăn thuần chay'] : []),
    ...(avoid.length > 0 ? [`tránh ${avoid.join(', ')}`] : []),
  ].join(' · ')
}

/** Những điều app không tính được nhưng người dùng cần biết. */
function Reminders({ profile }: { profile: Profile }) {
  const child = ageOf(profile, new Date()) < ADULT_AGE
  return (
    <>
      {profile.conditions.includes('tieu-duong') && (
        <Note tone="notice">Nếu bạn đang dùng insulin hoặc thuốc hạ đường huyết, hãy hỏi bác sĩ trước khi đổi lượng tinh bột trong bữa ăn.</Note>
      )}
      {profile.vegan && (
        <Note tone="notice">
          {child
            ? 'Trẻ ăn thuần chay dễ thiếu vitamin B12, canxi và sắt. Hãy hỏi bác sĩ về việc bổ sung.'
            : 'Món thuần chay hầu như không có vitamin B12. Hãy dùng thực phẩm bổ sung B12 hoặc viên uống theo lời khuyên của bác sĩ.'}
        </Note>
      )}
    </>
  )
}
