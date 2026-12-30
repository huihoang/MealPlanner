import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const PORCELAIN = '#f2f6fa'

export default defineConfig({
  // Đường dẫn tương đối, để đặt ở thư mục con nào trên máy chủ cũng chạy.
  base: './',
  // Cả app nằm trong một file để dùng offline, khoảng 160 kB sau khi nén.
  build: { chunkSizeWarningLimit: 700 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Smart Meal Planner',
        short_name: 'Thực đơn',
        description: 'Lên thực đơn 7 ngày theo sức khoẻ của bạn, tính chi phí và ra danh sách đi chợ.',
        lang: 'vi',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: PORCELAIN,
        theme_color: PORCELAIN,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 20_000,
  },
})
