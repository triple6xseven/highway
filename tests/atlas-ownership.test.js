import test from 'node:test'
import assert from 'node:assert/strict'
import {driverCluster} from '../src/driver-cluster.js'
import {printMaterial} from '../src/print-material.js'
import {prints} from '../src/vinyl-book.js'

function drawing(t){
  const created=[],old=globalThis.document
  const pen=new Proxy({}, {get:(_,key)=>key==='createRadialGradient'||key==='createLinearGradient'?
    ()=>({addColorStop(){}}):key==='measureText'?()=>({width:33}):()=>{}})
  globalThis.document={createElement(){
    const canvas={width:300,height:150,getContext:()=>pen}
    created.push(canvas)
    return canvas
  }}
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old})
  return created
}
test('park keeps finished Driver pixels, revokes partial and replaced dial sheets',t=>{
  const sheets=drawing(t),c=driverCluster(),area=s=>s.width*s.height
  c.prepare(8500)
  const map=c.mesh.material.map
  assert.equal(area(sheets[0]),1024*512)
  let drops=0
  map.addEventListener('dispose',()=>drops++)
  c.prepare(9000,true)
  c.parkGPU()
  assert.equal(drops,1)
  assert.equal(area(sheets[1]),0)
  assert.equal(c.mesh.material.map,map)
  assert.equal(area(map.image),1024*512)
  assert.equal(c.prepare(8500),true)
  assert.equal(sheets.length,2,'no new raster on resume')
  c.prepare(8200,true)
  c.prepare(8500)
  assert.equal(area(sheets[2]),1024*512,'visible old dial must not starve a warming replacement')
  c.prepare(7100)
  assert.equal(map.image,null)
  assert.deepEqual(sheets.map(area),[0,0,0,1024*512])
  c.prepare(6500,true)
  c.dispose()
  c.dispose()
  assert.equal(c.mesh.material.map,null)
  assert.deepEqual(sheets.map(area),[0,0,0,0,0])
})
test('materials shrink only their own decoded print, never the borrowed live editor',t=>{
  const sheets=drawing(t),uniforms={inked:{value:0},printMap:{value:null}},m=printMaterial(uniforms,1)
  const borrowed={width:512,height:512,getContext:()=>({})}
  const id='000000000000115c',ink=JSON.stringify([[13,0,520,510,14,0,0xffffff]])
  t.after(()=>prints.records.delete(id))
  m.set(borrowed);m.set(id)
  assert.equal(borrowed.width,512)
  assert.equal(uniforms.printMap.value,null)
  assert.equal(prints.put(id,ink),true)
  assert.equal(sheets.length,1)
  assert.equal(sheets[0].width,512)
  m.set(borrowed)
  assert.equal(sheets[0].width,0)
  assert.equal(uniforms.printMap.value.image,borrowed)
  m.clear()
  assert.equal(borrowed.width,512)
  assert.equal(borrowed.height,512)
})
