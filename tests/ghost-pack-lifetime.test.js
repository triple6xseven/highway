import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mountainRoutes,isSharedPass} from '../src/mountain-contract.js'
import {readPracticeSlot,readTape} from '../src/world-ghost.js'
import {PassGhosts,unpackLines,unpackExtraLines} from '../src/pass-ghosts.js'

const files=['solo-paces.hwg','paces.hwg','solo-extra-paces.hwg','city-extra-paces.hwg']
const load=name=>Uint8Array.from(readFileSync(new URL('../public/'+name,import.meta.url))).buffer
test('session practice packs borrow only their owned clips; public decoders preserve the caller snapshot',async t=>{
  const {practiceLines}=await import('../src/pass-ghosts.js?pack-lifetime')
  const packs=files.map(load)
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{baseURI:'https://example.test/'}})
  t.after(()=>prior?Object.defineProperty(globalThis,'document',prior):delete globalThis.document)
  const fetch=t.mock.method(globalThis,'fetch',async u=>({ok:true,arrayBuffer:async()=>packs[files.indexOf(u.pathname.slice(1))]}))
  const slice=ArrayBuffer.prototype.slice
  let copies=0
  t.mock.method(ArrayBuffer.prototype,'slice',function(...args){
    if(packs.includes(this))copies++
    return slice.apply(this,args)
  })
  let clips=0,samples=0
  for(const city of [false,true])for(const direction of [1,-1])for(const {index} of mountainRoutes){
    const live=await practiceLines(index,direction,city)
    const shared=isSharedPass(index),source=packs[+city+(shared?0:2)]
    const decode=shared?unpackLines:unpackExtraLines
    const independent=slice.call(source,0),snap=decode(independent,index,direction,city)
    new Uint8Array(independent).fill(0)
    for(const key of ['time','drift']){
      const a=live?.[key],b=snap?.[key]
      assert.equal(!!a,!!b)
      if(!a)continue
      clips++
      const pa={},pb={}
      for(let ms=0;ms<a.duration;ms+=a.step*.5){
        assert.deepEqual(a.sample(ms,pa),b.sample(ms,pb));samples++
      }
      assert.deepEqual(a.sample(a.duration,pa),b.sample(b.duration,pb));samples++
      assert.equal(a.points,b.points)
    }
  }
  assert(clips>=100&&samples>=100000);assert.equal(copies,0);assert.equal(fetch.mock.callCount(),4)
})

test('views cannot read outside a clip and network inputs still require an entire ArrayBuffer',()=>{
  const data=load(files[0]),v=new DataView(data),a=v.getUint32(4),b=v.getUint32(8)
  const {time:reference}=unpackLines(data,0,1)
  for(const [from,to] of [[-1,b],[a,b+1],[a,a],[b,a],[data.byteLength,data.byteLength+1],[a+.5,b],[NaN,b],[a,Infinity]]){
    assert.equal(readPracticeSlot(data,from,to,reference.kind,0,reference.leader,false),null)
  }
  assert.equal(readPracticeSlot(data,a,b,reference.kind,0,reference.leader,true),null)
  assert.equal(readTape(new DataView(data,a,b-a),reference.kind,0,reference.leader),null)
  assert.deepEqual(readPracticeSlot(data,a,b,reference.kind,0,reference.leader,false).sample(123,{}),reference.sample(123,{}))
})

test('leaving a pass releases the last sampled recordings, not just their selected rows',()=>{
  const l=unpackLines(load(files[0]),0,1),p=new PassGhosts()
  p.practice(l,true,true)
  const g={player:{x:1}},run={active:true,index:0,direction:1,elapsed:0,previous:0,lap:0}
  const out=p.pace(g,run),other=out.other,prior=out.rack
  assert.equal(out.tape,l.time);assert.equal(other.tape,l.drift)
  p.clear()
  assert.equal(out.tape,null);assert.equal(other.tape,null);assert.equal(out.other,null)
  p.practice(l,true,true)
  assert.equal(p.pace(g,run),out);assert.equal(out.rack,prior);assert.equal(out.other,other)
  assert.equal(out.tape,l.time);assert.equal(other.tape,l.drift)
})
