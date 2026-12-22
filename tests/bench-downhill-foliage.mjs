import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Group,Scene} from 'three'

// Compare independently baked complete terrain/lamps, bounds and draw windows.
// Count cold-build work, not FPS or phone thermals. Fresh modules isolate City caches.
assert(process.argv[2],'usage: node tests/bench-downhill-foliage.mjs <baseline-checkout>')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
let bytes=0,sections=0
const result=[]
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
for(const connected of [false,true]){
  const make=await Promise.all(roots.map(async root=>(await import(new URL('src/touge-scenery.js?foliage='+connected,root))).makeTouge))
  for(let route=0;route<=14;route++){
    const draws=make.map(fn=>fn(new Scene(),{clock:{value:0},valleyRange:{value:270}},connected?{section:()=>new Group()}:null,route))
    const counts=[0,0]
    try{
      for(let k=0;k<20;k++){
        const parts=draws.map((draw,version)=>{
          const sin=Math.sin,cos=Math.cos
          try{
            Math.sin=x=>{counts[version]++;return sin(x)}
            Math.cos=x=>{counts[version]++;return cos(x)}
            return draw.prepare(k*120+60,0,route)
          }finally{Math.sin=sin;Math.cos=cos}
        })
        assert.deepEqual(parts[0].userData.window,parts[1].userData.window)
        for(let child=0;child<2;child++){
          const [a,b]=parts.map(part=>part.children[child].geometry)
          assert.deepEqual(a.boundingSphere,b.boundingSphere)
          assert.deepEqual(a.userData,b.userData)
          assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes))
          for(const name of [...Object.keys(a.attributes),'index']){
            const u=(a.attributes[name]??a[name])?.array,v=(b.attributes[name]??b[name])?.array
            if(!u){assert.equal(v,undefined);continue}
            assert.equal(u.constructor.name,v.constructor.name)
            assert.equal(Buffer.compare(raw(u),raw(v)),0,'changed buffer: '+[connected,route,k,child,name])
            bytes+=u.byteLength
          }
        }
        sections++
      }
    }finally{draws.forEach(draw=>draw.release())}
    result.push({connected,route,before:counts[0],after:counts[1]})
  }
}
assert(result.some(r=>r.after<r.before))
// This bench can also compare the later exact station-frame reuse on the
// seven hand-authored routes; earlier procedural foliage stays unchanged.
if(process.argv.includes('--authored-frames')){
  assert(result.filter(r=>r.route>=8).every(r=>r.after<r.before))
  assert(result.filter(r=>r.route<8).every(r=>r.after===r.before))
}else assert(result.filter(r=>[0,5,7].includes(r.route)).every(r=>r.after<r.before*.5),'lost foliage profile reuse')
assert(result.every(r=>r.after<=r.before))
console.log(JSON.stringify({sections,matchingBytes:bytes,trigCalls:result},null,2))
