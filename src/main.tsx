import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/latin-700.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './styles.css'
import { App } from './ui/App'
import { showToast } from './ui/toast'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Bản mới chỉ thay khi người dùng bấm, để không mất thứ đang nhập dở.
const update = registerSW({
  onNeedRefresh: () => showToast({ text: 'Có bản mới', sticky: true, action: { label: 'Cập nhật', run: () => void update(true) } }),
})
