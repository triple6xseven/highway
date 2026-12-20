import { defineConfig } from 'vite'
export default defineConfig({
  base:'./',
  define:{__RIDE_BUILD__:JSON.stringify(process.env.GITHUB_SHA?.slice(0,10)||'local')},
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
