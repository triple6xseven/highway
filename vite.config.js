import { defineConfig } from 'vite'
export default defineConfig({
  base:'./',
  build:{
    target:'safari16',
    chunkSizeWarningLimit:750,
    rolldownOptions:{
      output:{
        codeSplitting:{groups:[{name:'three',test:/node_modules[\\/]three[\\/]/}]}
      }
    }
  }
})
