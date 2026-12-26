import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Count full HWG1 validations, not allocations: immutable fetched bundles
// no longer need to copy the two clips to validate a chooser/board.
function trackValidation(t){
  const read=t.mock.method(DataView.prototype,'getUint32')
  return ()=>read.mock.calls.filter(c=>c.arguments[0]===0&&c.this.byteOffset>0).length
}

test('a late chooser load cannot decode fallback runs during the ride; repeated opens reuse only verified model IDs',async t=>{
  const mod=await import('../src/pass-ghosts.js?chooser-cancel')
  const files=new Map(['paces.hwg','solo-paces.hwg'].map(name=>[name,
    Uint8Array.from(readFileSync(new URL('../public/'+name,import.meta.url))).buffer]))
  let resolveFetch
  const fetch=t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>{
    resolveFetch=()=>resolve({ok:true,arrayBuffer:async()=>files.get(url.pathname.slice(1))})
  }))
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:{baseURI:'https://example.test/'},configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  const validations=trackValidation(t)
  let open=true
  const late=mod.chooserPracticeCars(true,()=>open)
  open=false;resolveFetch()
  assert.equal(await late,null)
  assert.equal(validations(),0,'no work on an already departed chooser')
  // City.open initially requests its pass tab and only then calls showModal.
  const beforeDialog=mod.chooserPracticeCars(true,()=>open)
  open=true
  const [a,b]=await Promise.all([beforeDialog,mod.chooserPracticeCars(true,()=>open)])
  assert.deepEqual(a,b)
  assert(Number.isInteger(a.time)&&Number.isInteger(a.drift))
  assert.equal(validations(),2,'shared first verification (one HWG1 header per line)')
  for(let i=0;i<8;i++)assert.deepEqual(await mod.chooserPracticeCars(true,()=>open),a)
  assert.equal(validations(),2)
  assert.equal(fetch.mock.callCount(),1)
  // An actual standalone board still validates both tapes and produces
  // sampleable poses; it also seeds that pack’s cheap chooser metadata.
  const playing=mod.practiceLines(0,1,false);resolveFetch()
  const lines=await playing
  assert.equal(validations(),4)
  assert(lines.time.sample(0,{}))
  assert.deepEqual(await mod.chooserPracticeCars(false,()=>true),{time:lines.time.variant,drift:lines.drift.variant})
  assert.equal(validations(),4)
  assert.equal(fetch.mock.callCount(),2)
})

test('chooser never warms a car from an invalid tape; playable lines still use complete validation',async t=>{
  const mod=await import('../src/pass-ghosts.js?chooser-invalid')
  const bytes=Uint8Array.from(readFileSync(new URL('../public/paces.hwg',import.meta.url)))
  const v=new DataView(bytes.buffer),offset=v.getUint32(4)
  // Plausible header; invalid speed in a later recorded pose.
  v.setUint16(offset+32+16*12+10,65535)
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:{baseURI:'https://example.test/'},configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  t.mock.method(globalThis,'fetch',async()=>({ok:true,arrayBuffer:async()=>bytes.buffer}))
  const cars=await mod.chooserPracticeCars(true,()=>true)
  assert.equal(cars.time,undefined)
  assert.ok(Number.isInteger(cars.drift))
  const lines=await mod.practiceLines(0,1,true)
  assert.equal(lines.time,undefined)
  assert(lines.drift.sample(0,{}))
})

test('one live seat or explicit ranked Watch keeps a shared read, but abandoned fallbacks are retriable',async t=>{
  const {readBoardPractice,readRankedReflexFilm}=await import('../src/pass-ghosts.js?board-owners')
  const {officialReflexResult}=await import('../src/reflex-official-results.js')
  const files=new Map(['paces.hwg','solo-paces.hwg','solo-extra-paces.hwg'].map(name=>[name,
    Uint8Array.from(readFileSync(new URL('../public/'+name,import.meta.url))).buffer]))
  let release
  const fetch=t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>{
    release=()=>resolve({ok:true,arrayBuffer:async()=>files.get(url.pathname.slice(1))})
  }))
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:{baseURI:'https://example.test/'},configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  const validations=trackValidation(t)
  let first=true,second=true
  const b={city:true,index:0,direction:1},a=readBoardPractice(b,()=>first)
  const c=readBoardPractice(b,()=>second)
  first=false;release();await Promise.all([a,c])
  assert(b.lines.time.sample(0,{}));assert(b.lines.drift.sample(0,{}))
  assert.equal(validations(),2,'second seat still owns the same board')
  const extra={city:false,index:14,direction:1}
  const both=[readBoardPractice(extra,()=>first),readBoardPractice(extra,()=>second)]
  second=false;release();await Promise.all(both)
  assert.equal(validations(),2)
  assert.equal(extra.lines,undefined,'not a missing recording')
  await readBoardPractice(extra,()=>true)
  assert(extra.lines.drift.sample(3200,{}));assert.equal(validations(),4)
  const ranked={city:false,index:0,direction:1},row=officialReflexResult('descent2','clear','standard',0,'time')
  const stale=readBoardPractice(ranked,()=>false),watch=readRankedReflexFilm(ranked,row,'time')
  release();await stale
  const film=await watch
  assert(film.official&&film.sample(100,{}));assert.equal(film.duration,row.time)
  assert.equal(validations(),6)
  assert.equal(fetch.mock.callCount(),3,'one request per pack, including re-entry')
})
