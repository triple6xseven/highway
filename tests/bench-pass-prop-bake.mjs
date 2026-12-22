import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Group,Matrix4,Scene} from 'three'

// Run against a distinct checkout. All terrain and lamp data is compared;
// connected passes additionally build their real City deck and its windows.
// Timings exclude parity checks, module load, and the renderer/GPU.
assert(process.argv[2],'usage: node tests/bench-pass-prop-bake.mjs BASELINE [paired rounds]')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function world(root){
  const load=path=>import(new URL('src/'+path+'.js',root))
  const {makeTouge}=await load('touge-scenery'),{climbs,crest,end}=await load('city/climbs')
  const {TileWriter}=await load('city/blocks-view'),{deck,paintMouth}=await load('city/ridge-art')
  const {roadData}=await load('city/ridge-road'),{packedWindow}=await load('draw-window')
  return {city:climbs.length,make(route,connected){
    const g=climbs[route],writer=connected?new TileWriter():null
    const section=(s,t)=>{
      const path=roadData(g)
      if(t===2400)paintMouth(writer,g,true)
      deck(writer,g,crest-t,s?crest-s:end)
      const part=new Group(),m=new Matrix4().makeScale(g.dir,1,g.dir)
      m.setPosition(-path.X*g.dir,-path.Y,-path.Z*g.dir)
      part.geometry=writer.finish()
      part.userData.window=packedWindow(part.geometry,m)
      return part
    }
    return makeTouge(new Scene(),{clock:{value:0},valleyRange:{value:335}},connected?{section}:null,route)
  }}
}
const worlds=await Promise.all(roots.map(world)),raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
let sections=0,bytes=0
for(const connected of [false,true])for(let r=0;r<(connected?worlds[0].city:15);r++){
  const streams=worlds.map(w=>w.make(r,connected))
  try{
    for(let i=0;i<20;i++){
      const [a,b]=streams.map(s=>s.prepare(i*120+60,0,r))
      assert.deepEqual(a.userData.window,b.userData.window)
      assert.equal(a.children.length,b.children.length)
      for(let j=0;j<a.children.length;j++){
        const x=a.children[j].geometry,y=b.children[j].geometry
        assert.deepEqual(x.boundingSphere,y.boundingSphere)
        assert.deepEqual(x.drawRange,y.drawRange)
        assert.deepEqual(a.children[j].userData.window,b.children[j].userData.window)
        assert.deepEqual(Object.keys(x.attributes),Object.keys(y.attributes))
        for(const key of [...Object.keys(x.attributes),'index']){
          const u=(x.attributes[key]??x[key])?.array,v=(y.attributes[key]??y[key])?.array
          assert.equal(u?.constructor,v?.constructor)
          if(u){assert.equal(raw(u).compare(raw(v)),0,'changed buffer: '+[connected,r,i,j,key]);bytes+=u.byteLength}
        }
      }
      sections++
    }
  }finally{streams.forEach(s=>s.release())}
}
const trials=Number(process.argv[3]??18),cpu=[[],[]],spans=[[],[]]
// Alternating complete routes forces the bounded CPU cache to evict each
// previous lap. Do not compare a cold rebuild to a reused geometry wrapper.
for(let round=0;round<trials+3;round++)for(const r of [0,2])for(const j of round%2?[1,0]:[0,1]){
  const stream=worlds[j].make(r,true),then=process.cpuUsage()
  try{
    for(let k=0;k<20;k++){
      const t=performance.now()
      assert(stream.prepare(k*120+60,0,r))
      if(round>=3)spans[j].push(performance.now()-t)
    }
    const used=process.cpuUsage(then)
    if(round>=3)cpu[j].push((used.user+used.system)/1000)
  }finally{stream.release()}
}
const q=a=>[.5,.95].map(f=>+a.toSorted((x,y)=>x-y)[Math.ceil(f*a.length)-1].toFixed(3))
console.log(JSON.stringify({sections,matchingBytes:bytes,pairedRounds:trials,twentySectionsCpuMs:cpu.map(q),
  oneSectionWallMs:spans.map(q),metric:'p50/p95, connected Midnight + Foxfire, cloud Node CPU build only'},null,2))
