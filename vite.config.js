import { defineConfig } from 'vite'
export default defineConfig({
  base:'./',
  build:{target:'safari16', chunkSizeWarningLimit:750}
})
