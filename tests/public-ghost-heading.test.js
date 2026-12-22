import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readTape,storePose,stampTape,ghostHeader,poseSize} from '../src/world-ghost.js'
import {carAt} from '../src/city/record-identity.js'
import {unpackLines} from '../src/pass-ghosts.js'

const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const epsilon=.0001
function clip(values,cuts=[],duration=(values.length-1)*200){
  const step=200,kind='radar',weather='clear',handling='sport',variant=0,points=1000
  const bytes=new Uint8Array(ghostHeader+values.length*poseSize),v=new DataView(bytes.buffer)
  for(const [i,yaw] of values.entries())storePose(v,ghostHeader+i*poseSize,i,0,3,yaw,0,{roll:0,steer:0,v:12},cuts.includes(i))
  stampTape(bytes,{step,kind,duration,weather,handling,variant,points})
  return readTape(bytes.buffer,kind,null,{value:points,weather,handling,car:carAt(variant)})
}
const at=(tape,t)=>tape.sample(t,{}).yaw
function speedJump(tape,t){
  const delta=.001,c=at(tape,t)
  return Math.abs(angle(at(tape,t+delta)-c)-angle(c-at(tape,t-delta)))*1000/delta
}

test('published five-hertz ReflexCore films keep their real poses without a turn-rate step on every knot',()=>{
  let originalWorst=0,newWorst=0,checked=0
  for(const file of ['paces.hwg','solo-paces.hwg']){
    const b=Uint8Array.from(readFileSync(new URL('../public/'+file,import.meta.url)))
    const raw=new DataView(b.buffer),city=file==='paces.hwg'
    for(const direction of [1,-1])for(let index=0;index<8;index++){
      const tapes=unpackLines(b.buffer,index,direction,city)
      for(const [key,tape] of Object.entries(tapes)){
        const start=raw.getUint32(4*(4*index+(direction===1?1:0)+(key==='time'?0:2)))
        assert.equal(tape.step,200)
        for(let i=1;i<Math.floor(tape.duration/tape.step)-1;i++){
          const t=i*tape.step,byte=start+ghostHeader+i*poseSize+8
          const a=raw.getInt16(byte-poseSize)*Math.PI/32767,b=raw.getInt16(byte)*Math.PI/32767,c=raw.getInt16(byte+poseSize)*Math.PI/32767
          assert.equal(at(tape,t),b)
          if(tape.cutAt(i)||tape.cutAt(i+1))continue
          originalWorst=Math.max(originalWorst,Math.abs(angle(c-b)-angle(b-a))*5)
          newWorst=Math.max(newWorst,speedJump(tape,t))
          const mid=angle(at(tape,t+89)-b),delta=angle(c-b)
          assert(mid>=Math.min(0,delta)-epsilon&&mid<=Math.max(0,delta)+epsilon)
          checked++
        }
      }
    }
  }
  assert(checked>10000&&originalWorst>.9,'measured an abrupt turn in the released recordings')
  assert(newWorst<.005,'turn rate must match on the two sides of each authored sample')
})

test('turns seek deterministically through ±π without easing over cuts or overshooting a reversing wheel',()=>{
  const vals=[2.6,3,-3,-2.8,1.9,1.6,2.4],t=clip(vals,[4],1177)
  const before=at(t,298)
  assert(Math.abs(before)>3.10)
  assert.equal(at(t,799.99),at(t,600))
  assert.equal(at(t,800),Math.round(1.9*32767/Math.PI)*Math.PI/32767)
  assert(speedJump(t,1000)<.0002)
  at(t,1100);at(t,0)
  assert.equal(at(t,298),before)
})
