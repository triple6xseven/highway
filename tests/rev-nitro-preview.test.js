import test from 'node:test'
import assert from 'node:assert/strict'
import {installRev} from '../src/rev.js'
import {tuneParts} from '../src/physics/profiles.js'

function fixture(t){
  const button=new EventTarget(),label={},detail={}
  button.querySelector=selector=>selector==='b'?label:detail
  button.offsetWidth=40
  button.setPointerCapture=()=>{}
  button.classList={toggle(){},add(){},remove(){}}
  button.style={getPropertyValue(){},setProperty(){}}
  const before={window:globalThis.window,document:globalThis.document}
  globalThis.window=new EventTarget()
  globalThis.document={getElementById:()=>button,documentElement:{classList:{contains:()=>false}}}
  t.after(()=>Object.assign(globalThis,before))
  const saved={variant:0,effects:true,levels:{}}
  const calls=[]
  const rev=installRev(saved,{unlock:()=>calls.push('unlock'),preview:car=>calls.push(car?{...car}:null)})
  rev.refresh()
  return {rev,calls,saved,button}
}
test('refreshing appearance leaves a quiet garage quiet',t=>{
  const {rev,calls}=fixture(t)
  for(const _ of ['bubbles','stars','stock']){
    rev.stop()
    rev.refresh()
    rev.tick(1/60)
    assert.equal(rev.preview(),null)
  }
  assert.deepEqual(calls,[])
})
test('an explicit burst ramps up, ends and never leaks into the next vehicle',t=>{
  const {rev,calls,saved}=fixture(t)
  rev.playNitro()
  for(let i=0;i<20;i++)rev.tick(1/60)
  assert.equal(rev.preview().nitroDemo,true)
  assert.ok(rev.preview().nitro>.8)
  assert.equal(calls.filter(x=>x==='unlock').length,1)
  for(let i=0;i<60;i++)rev.tick(1/60)
  assert.equal(rev.preview(),null)
  assert.equal(calls.at(-1),null)
  rev.playNitro()
  rev.tick(.1)
  saved.variant=2
  rev.refresh()
  assert.equal(rev.preview(),null)
  assert.equal(calls.at(-1),null)
})
test('editing stops an active preview and a later explicit preview can retrigger',t=>{
  const {rev,calls}=fixture(t)
  rev.playNitro()
  rev.tick(.1)
  rev.stop()
  rev.refresh()
  rev.tick(.1)
  assert.equal(rev.preview(),null)
  assert.equal(calls.at(-1),null)
  rev.playNitro()
  rev.tick(.1)
  assert.ok(rev.preview()?.nitro>.6)
  rev.stopNitro()
  assert.equal(calls.at(-1),null)
})

test('pressing Rev during Nitro preserves touch release and returns to idle',t=>{
  const {rev,button}=fixture(t)
  const pointer=type=>button.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{button:0,pointerId:4}))
  rev.playNitro()
  rev.tick(.1)
  pointer('pointerdown')
  assert.equal(rev.preview().nitroDemo,false)
  rev.tick(.22)
  pointer('pointerup')
  for(let i=0;i<320;i++)rev.tick(1/60)
  assert.equal(rev.preview(),null)
})


test('garage engine upgrade changes neutral rev response without changing car identity or starting an audition',t=>{
  const {rev,calls,saved}=fixture(t)
  const steps=()=>{for(let i=0;i<8;i++)rev.tick(1/120);return rev.preview().rpm}
  rev.playNitro();const stock=steps();rev.stop()
  saved.tuning=[tuneParts(null,{engine:3})]
  rev.refresh()
  assert.equal(rev.preview(),null)
  const started=calls.filter(x=>x==='unlock').length
  rev.playNitro();const modified=steps()
  assert.ok(modified>stock+50,'a stronger engine revs faster with the same pedal and crank inertia')
  assert.equal(rev.preview().variant,0)
  saved.tuning=[tuneParts(null,{engine:1})]
  const before=rev.preview().rpm
  rev.refresh()
  assert.equal(rev.preview().rpm,before,'changing a tune does not restart the engine preview')
  assert.equal(calls.filter(x=>x==='unlock').length,started+1)
})
