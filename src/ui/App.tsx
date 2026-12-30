import { useStorageStatus } from '../store/storage'
import { STORAGE_KEY, useApp, catalogOf } from '../store/store'
import { Note } from './common'
import { downloadText } from './download'
import { FridgePage } from './fridge/FridgePage'
import { Nav } from './Page'
import { PlanPage } from './plan/PlanPage'
import { ProfilePage } from './profile/ProfilePage'
import { RecipeFormPage } from './recipes/RecipeFormPage'
import { RecipePage } from './recipes/RecipePage'
import { RecipesPage } from './recipes/RecipesPage'
import { useRoute, type Route } from './router'
import { ShoppingPage } from './shopping/ShoppingPage'
import { Toaster } from './toast'

export function App() {
  const route = useRoute()
  const welcomed = useApp((s) => s.welcomed)
  const page = welcomed ? (route.parts[0] ?? 'thuc-don') : 'ho-so'
  return (
    <>
      {welcomed && <Nav current={page} />}
      <div className={welcomed ? 'lg:pl-56' : ''}>
        <StorageNotice />
        <CurrentPage page={page} route={route} />
      </div>
      <Toaster />
    </>
  )
}

function CurrentPage({ page, route: { parts, query } }: { page: string; route: Route }) {
  const [, id, action] = parts
  const recipe = useApp((s) => (id && action === 'sua' ? catalogOf(s).recipes.get(id) : undefined))
  switch (page) {
    case 'ho-so':
      return <ProfilePage />
    case 'mon-an':
      if (id === 'moi') return <RecipeFormPage key="moi" />
      if (recipe) return <RecipeFormPage key={id} recipe={recipe} />
      if (id) return <RecipePage key={`${id}?${query}`} id={id} query={query} />
      return <RecipesPage />
    case 'tu-lanh':
      return <FridgePage />
    case 'di-cho':
      return <ShoppingPage />
    default:
      return <PlanPage />
  }
}

/** Báo khi trình duyệt không cho lưu, hoặc khi dữ liệu cũ đọc không được. */
function StorageNotice() {
  const { failed, lost } = useStorageStatus()
  if (!failed && !lost) return null
  return (
    <div className="mx-auto max-w-[1240px] space-y-2 px-4 pt-3 sm:px-6">
      {failed && <Note tone="over">Trình duyệt không cho lưu dữ liệu, có thể do hết chỗ hoặc đang ở chế độ ẩn danh. Tắt app là mất những gì vừa nhập.</Note>}
      {lost && (
        <Note tone="notice">
          <p>
            {lost.what === ''
              ? 'Dữ liệu cũ không đọc được nên app bắt đầu lại từ đầu.'
              : `Dữ liệu đã lưu bị hỏng một phần: không đọc được ${lost.what}. Những thứ khác vẫn nguyên.`}{' '}
            Bản cũ vẫn được giữ riêng trên máy này.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-soft btn-small" onClick={() => downloadText(`${STORAGE_KEY}-ban-cu.json`, lost.raw)}>Tải bản cũ</button>
            <button type="button" className="btn btn-quiet btn-small" onClick={() => useStorageStatus.setState({ lost: null })}>Đã hiểu</button>
          </div>
        </Note>
      )}
    </div>
  )
}
