// node tests/bench-fleet-preparation.mjs [checkout=.]
// Repeat on an unmodified checkout to compare asset bytes and selection work.
// This exercises CPU preparation, not frame rate or actual GPU memory.
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=resolve(process.argv[2]||'.')
const load=file=>import(pathToFileURL(resolve(root,'src',file)).href)
const {makeCar,trimCars,vehicleParts}=await load('cars.js')
const {models}=await load('garage.js')
const sha=createHash('sha256')
let bytes=0,kitMaterializations=0,kitCopiedBytes=0,inKit=false
const prototype=vehicleParts.Panels.prototype,finish=prototype.geometry
prototype.geometry=function(){
  const g=finish.call(this)
  if(inKit){
    kitMaterializations++
    for(const a of [g.index,...Object.values(g.attributes)])kitCopiedBytes+=a.array.byteLength
  }
  return g
}
function snapshot(g){
  for(const a of [g.index,...Object.values(g.attributes)]){
    const view=a.array
    sha.update(Buffer.from(view.buffer,view.byteOffset,view.byteLength))
    bytes+=view.byteLength
  }
  sha.update(JSON.stringify(g.boundingSphere))
}
for(let id=0;id<models.length;id++){
  const car=makeCar(0xff3721,'hero',id)
  car.traverse(o=>{if(o.isMesh)snapshot(o.geometry)})
  const mesh=car.children[0].children[0]
  for(const kit of [0x900,85,255,0xcff]){
    inKit=true
    car.userData.customize(0xff3527,true,0xffffff,'',kit)
    inKit=false
    snapshot(mesh.geometry)
  }
  car.userData.release()
}
for(let i=0;i<4;i++){
  const c=makeCar(0xff3721,i===3?'rival':'traffic',i)
  snapshot(c.children[0].children[0].geometry)
}
prototype.geometry=finish
const carousel=[0,27,28,...Array.from({length:48},(_,i)=>i%2?28:27)]
const elapsed=[]
let builds,residents
for(let round=0;round<12;round++){
  builds=residents=0
  const cache=[]
  const start=performance.now()
  for(const id of carousel){
    if(!cache[id]){cache[id]=makeCar(0xff3721,'hero',id);builds++}
    trimCars(cache,id)
    cache[id].userData.customize(0xff3527,true,0xffffff,'',0xcff)
    residents=Math.max(residents,cache.filter(Boolean).length)
  }
  if(round>=3)elapsed.push(performance.now()-start)
  for(const c of cache)c?.userData.release()
}
elapsed.sort((a,b)=>a-b)
console.log(JSON.stringify({cars:models.length,bytes,sha256:sha.digest('hex'),kitMaterializations,kitCopiedBytes,
  carouselSelections:carousel.length,builds,residents,medianCarouselMs:+elapsed[elapsed.length>>1].toFixed(2)},null,2))
