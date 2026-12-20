import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import {Scene} from 'three'
import {makeSkid} from '../src/skid.js'

const baselineRoot=process.argv[2]
assert(baselineRoot,'Usage: node tests/bench-skid-orientation.mjs BASELINE_CHECKOUT')
const before=(await import(pathToFileURL(resolve(baselineRoot,'src/skid.js')))).makeSkid
const wrap=x=>((x+1080)%2160+2160)%2160-1080
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
const road=(d,x,v)=>v.set(x+Math.sin(d*.06)*9,Math.sin(d*.035)*2,-d)
const citySpace={wrap,angle}
const cases=[true,false]
const frames=Array.from({length:840},(_,i)=>{
  const segment=i%280,s=(i<560?i:i-280)*.29+4080
  return {s,x:1077+i*.16+4*Math.sin(i*.039),z:1076+i*.24,altitude:18+.08*i+Math.sin(i*.04),
    yaw:angle(2.9+i*.013),slip:segment<180?.38+Math.sin(i*.112)*.19:0,
    v:24+Math.sin(i*.093)*11,bank:Math.sin(i*.078)*.6,grade:Math.sin(i*.14)*.23,
    impact:i%251===46?.69:0,scrape:i%61===12?1:0,hitSide:i%2?1:-1,hitArm:i%3===0?1.31:-.39,
    airY:segment>165&&segment<184?.22:0,adrenaline:i%127<19}
})
function makeCase(factory,city){
  const scene=new Scene()
  const step=factory(scene,road,city?citySpace:null),player={...frames[0]}
  const eye={x:0,z:0}
  function draw(i){
    const source=frames[i]
    Object.assign(player,source)
    if(city){player.x=wrap(player.x);player.z=wrap(player.z)}
    eye.x=city?wrap(player.x-5):player.x
    eye.z=city?wrap(player.z+5):player.z
    step(player,i%211===2?0:1/60,i%187<58?.72:0,i%233!==88,i%281>=121&&i%281<195,i%137>=125,eye)
  }
  return {draw,scene}
}
const bytes=(field,count)=>Buffer.from(field.array.buffer,field.array.byteOffset,count*field.itemSize*4)
let floatBytes=0,visibleDraws=0
for(const city of cases){
  const old=makeCase(before,city),next=makeCase(makeSkid,city)
  for(let i=0;i<frames.length;i++){
    old.draw(i);next.draw(i)
    for(const [j,l] of old.scene.children.entries()){
      const r=next.scene.children[j]
      assert.equal(r.visible,l.visible)
      const g=l.geometry,q=r.geometry
      assert.equal(q.drawRange.count,g.drawRange.count)
      assert.equal(q.instanceCount,g.instanceCount)
      if(!l.visible)continue
      visibleDraws++
      for(const field of j===0?['position','trace']:['origin','params']){
        const rows=j===0?(g.drawRange.count/12+1)*4:g.instanceCount
        const a=bytes(g.attributes[field],rows),b=bytes(q.attributes[field],rows)
        assert(a.equals(b),[city,i,j,field].join(':'))
        floatBytes+=a.length
        g.attributes[field].clearUpdateRanges()
        q.attributes[field].clearUpdateRanges()
      }
    }
  }
}

const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)]
for(const city of cases){
  const pairs=[makeCase(before,city),makeCase(makeSkid,city)],times=[[],[]]
  for(let n=0;n<19;n++)for(const order of n%2?[1,0]:[0,1]){
    const trial=pairs[order],start=performance.now()
    for(let rep=0;rep<12;rep++)for(let i=0;i<frames.length;i++){
      trial.draw(i)
      for(const l of trial.scene.children)for(const f in l.geometry.attributes)l.geometry.attributes[f].clearUpdateRanges()
    }
    if(n>=4)times[order].push(performance.now()-start)
  }
  console.log(JSON.stringify({mode:city?'city':'standalone',before:median(times[0]),after:median(times[1]),
    pairedPercent:+(100*median(times[1].map((x,i)=>x/times[0][i]-1))).toFixed(2),samples:times[0].length,framesPerSample:12*frames.length}))
}
console.log(JSON.stringify({identicalFrames:cases.length*frames.length,visibleDraws,floatBytes}))
