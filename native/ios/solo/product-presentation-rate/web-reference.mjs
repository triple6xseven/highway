import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const p=resolve(process.argv[2],'src/graphics.js')
assert.equal(createHash('sha256').update(readFileSync(p)).digest('hex'),'a9e1136885c2a1c4d08dbcf68659709fedf58909c927bcb00e33af52d1eaaec3')
const {renderPlan,normalizeGraphics,detectDevice}=await import(pathToFileURL(p))
let checks=0
for(const quality of ['auto','eco','high','ultra']){
 for(const pc of [false,true])for(const adaptiveQuality of [false,true]){
  const device=detectDevice({userAgent:'iPhone',platform:'iPhone'})
  for(const target of ['30','60']){
   const g=normalizeGraphics({target,pc,adaptiveQuality,saver:false})
   assert.equal(renderPlan(device,quality,g).target,Number(target))
   checks++
  }
 }
}
console.log('ASHLEY_PRESENTATION_RATE_WEB_PASS explicitTargetComparisons='+checks+' originalIOS=true saver=false')
