import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setImmediate as tick} from 'node:timers/promises'
import {Group,Scene} from 'three'

// Run against an independent baseline with the same route data, not a live
// room. Count tagged, still-reachable writer backing bytes after an explicit
// GC; this is neither total heap nor physical phone memory/thermal telemetry.
assert(global.gc&&process.argv[2],'node --expose-gc tests/bench-downhill-writer-residency.mjs <baseline checkout>')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
const make=await Promise.all(roots.map(async root=>(await import(new URL('src/touge-scenery.js',root))).makeTouge))
const uniform=()=>({clock:{value:0},valleyRange:{value:270}})
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
let matched=0,sections=0,maxAuthoredStandaloneLanes=0
for(const connected of [false,true])for(let route=0;route<15;route++){
  const draws=make.map(create=>create(new Scene(),uniform(),connected?{section:()=>new Group()}:null,route))
  try{
    for(let i=0;i<20;i++){
      const parts=draws.map(draw=>draw.prepare(i*120+60,0,route))
      assert.deepEqual(parts[0].userData.window,parts[1].userData.window)
      for(let child=0;child<2;child++){
        const [a,b]=parts.map(part=>part.children[child].geometry)
        assert.deepEqual(a.boundingSphere,b.boundingSphere)
        assert.deepEqual(a.userData,b.userData)
        assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes))
        for(const key of [...Object.keys(a.attributes),'index']){
          const u=(a.attributes[key]??a[key])?.array,v=(b.attributes[key]??b[key])?.array
          if(!u){assert.equal(v,undefined);continue}
          assert.equal(u.constructor,v.constructor)
          assert.equal(Buffer.compare(bytes(u),bytes(v)),0,'changed buffer: '+[connected,route,i,child,key])
          matched+=u.byteLength
          if(!connected&&route>=8&&!child)maxAuthoredStandaloneLanes=Math.max(maxAuthoredStandaloneLanes,u.length)
        }
      }
      sections++
    }
  }finally{draws.forEach(draw=>draw.release())}
}

// This is an audit of current authored content, not a limit in the writer.
assert(maxAuthoredStandaloneLanes<=18432)
const rows=[]
for(const [version,create] of make.entries()){
  const trace=[],types=['Float32Array','Uint16Array','Uint32Array'],restore=[]
  for(const name of types){
    const Type=globalThis[name]
    restore.push(()=>{globalThis[name]=Type})
    globalThis[name]=class extends Type{
      constructor(...args){
        super(...args)
        if(this.length>=18432&&/at (?:new Triples|Triples\.push) \(/.test(new Error().stack))
          trace.push({ref:new WeakRef(this),bytes:this.byteLength})
      }
    }
  }
  async function snapshot(){
    await tick();global.gc();await tick();global.gc()
    return trace.reduce((n,x)=>n+(x.ref.deref()?x.bytes:0),0)
  }
  try{
    for(const route of [5,14]){
      const draw=create(new Scene(),uniform(),null,route)
      try{
        const before=trace.length
        draw.prepare(60,0,route)
        const entry=await snapshot()
        for(let i=1;i<20;i++)draw.prepare(i*120+60,0,route)
        const complete=await snapshot(),allocations=trace.length-before
        assert.equal(draw.prepare(60,0,route),null)
        // The extra "empty" stream call above must not be necessary for collection.
        assert(draw.trim()); const restored=draw.prepare(60,0,route)
        assert(restored?.children[0].geometry.attributes.position.count>0)
        const revisited=await snapshot()
        rows.push({version,route,entry,complete,revisited,allocations})
      }finally{draw.release()}
      assert.equal(await snapshot(),0,'release retained writer')
    }
  }finally{restore.forEach(fn=>fn())}
}
for(const a of rows.filter(r=>!r.version)){
  const b=rows.find(r=>r.version&&r.route===a.route)
  assert(a.complete>0&&a.revisited>0&&b.complete===0&&b.revisited===0)
  assert.equal(a.allocations,b.allocations,'additional writer allocations')
  assert(b.entry>0&&(b.route===14?b.entry<a.entry:b.entry===a.entry))
}
console.log(JSON.stringify({sections,matchedBytes:matched,maxAuthoredStandaloneLanes,writerBytes:rows},null,2))
