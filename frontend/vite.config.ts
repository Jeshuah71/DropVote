import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3009' } },
  plugins: [react()],
})
