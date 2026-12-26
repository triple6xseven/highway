import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { buildInfo } from './scripts/build-info.js'
const {id,releaseAt}=buildInfo()
export default defineConfig({
  base:'./',
  define:{__RIDE_BUILD__:JSON.stringify(id),__HIGHWAY_RELEASE_AT__:JSON.stringify(releaseAt)},
  build:{
    target:'safari16',
    chunkSizeWarningLimit:750,
    rolldownOptions:{
      input:{index:fileURLToPath(new URL('./index.html',import.meta.url)),deviceLab:fileURLToPath(new URL('./device-lab.html',import.meta.url))},
      output:{
        codeSplitting:{groups:[{name:'three',test:/node_modules[\\/]three[\\/]/}]}
      }
    }
  }
})
