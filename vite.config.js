import { defineConfig } from 'vite'
import { buildInfo } from './scripts/build-info.js'
const {id,releaseAt}=buildInfo()
export default defineConfig({
  base:'./',
  define:{__RIDE_BUILD__:JSON.stringify(id),__HIGHWAY_RELEASE_AT__:JSON.stringify(releaseAt)},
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
