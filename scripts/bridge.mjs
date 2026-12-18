import {rolldown} from 'rolldown'

// Keep the relay outside the Pages bundle and its offline cache.
const build=await rolldown({input:'bridge/worker.js',external:['cloudflare:workers']})
try{
  await build.write({file:'.local/worker.mjs',format:'es',minify:true})
}finally{await build.close()}
