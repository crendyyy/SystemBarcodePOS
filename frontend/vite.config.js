import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// `npm run dev:https` menyalakan HTTPS (sertifikat self-signed) supaya kamera
// scan barcode bisa dipakai saat mencoba dari HP/iPad di jaringan lokal.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === 'https' && basicSsl()],
  server: {
    host: true,
    // Saat development, request /api diteruskan ke server PHP lokal.
    proxy: {
      '/api': 'http://192.168.36.101:8001',
    },
  },
}))
