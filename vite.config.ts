import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // GitHub Pages serves project sites from /<repo>/, so the base path must
  // match the repository name.
  base: '/FrankenFighter/',
  plugins: [react()],
  // On the LAN too, so phones on the same Wi-Fi can join.
  server: { host: true, port: 5180, strictPort: true },
})
