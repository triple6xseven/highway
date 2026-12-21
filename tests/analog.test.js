import {firstRunTouchOptions,resetThumbGesturesOnce} from '../src/analog.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import { analogAxis, normalizeAnalog } from '../src/analog.js'
import { createInput } from '../src/input.js'
import { createKeymap } from '../src/keyboard.js'

test('A deep diagonal pulls the handbrake with one thumb and releases into throttle',t=>{
  const {pointer,read}=controls(t,{drift:true,analog:{layout:2,driftPull:true}})
  pointer('down')
  pointer('move',0,80)
  assert.equal(read().handbrake,0)
  assert.equal(read().brake,1)
  pointer('up')
  pointer('down')
  pointer('move',40,45)
  assert.equal(read().handbrake,0)
  assert(read().brake>.6)
  pointer('move',40,72)
  assert.equal(read().handbrake,1)
  assert.equal(read().brake,0)
  assert(read().steer>.4)
  pointer('move',-37,72)
  assert.equal(read().handbrake,1)
  assert(read().steer<-.4)
  pointer('move',-35,-48)
  assert.equal(read().handbrake,0)
  assert(read().throttle>.8)
  pointer('cancel')
  assert.deepEqual(read(),neutral)
})

test('a second push at full gas starts nitro and easing back releases it',t=>{
  const {pointer,read}=controls(t,{analog:{layout:2,pushNitro:true}})
  pointer('down')
  pointer('move',6,-59)
  assert.equal(read().nitro,false)
  pointer('move',12,-83)
  assert.equal(read().nitro,true)
  pointer('move',0,-73)
  assert.equal(read().nitro,false)
  pointer('cancel')
  assert.deepEqual(read(),neutral)
})

test('One-thumb handbrake can be disabled for regular service braking',t=>{
  const {pointer,read}=controls(t,{drift:true,analog:{driftPull:false}})
  pointer('down')
  pointer('move',70,110)
  assert.deepEqual(read(),{...neutral,brake:1,steer:1})
})

const neutral = {steer:0, throttle:0, brake:0, handbrake:0, nitro:false}

// Mirror the browser event surfaces while using the live adapters and sampling code.
function controls(t, {preset='sport', mode='thumb', size=120, analog, drift=false, playing=()=>true, keys=null}={}) {
  const elements = {}
  for (const id of ['hud','stick','thumbGuide','gas','brake','handbrake','left','right','nitro']) {
    elements[id] = Object.assign(new EventTarget(), {
      id, closest:() => null, setPointerCapture() {},
      classList:{toggle(){},remove(){}}, style:{setProperty(){}},
      getBoundingClientRect:() => ({left:70, top:140, width:260, height:220})
    })
  }
  const surfaces = {
    document:{getElementById:id => elements[id]},
    window:Object.assign(new EventTarget(), {isSecureContext:true, DeviceOrientationEvent:{}}),
    screen:{}
  }
  for (const [name,value] of Object.entries(surfaces)) {
    const old = Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis, name, {configurable:true, value})
    t.after(() => old ? Object.defineProperty(globalThis,name,old) : delete globalThis[name])
  }
  const saved = {controlSize:size, analog}
  const input = createInput(playing, () => {}, () => {}, () => ({x:0}), () => mode,
    () => drift, () => !drift, () => preset, saved,null,keys)
  const pointer = (type,x=0,y=0,id=1) => elements.hud.dispatchEvent(Object.assign(new Event('pointer'+type),
    {button:0, pointerId:id, clientX:200+x, clientY:250+y}))
  const button = (name,type,y=0,id=2) => elements[name]['onpointer'+type]({
    pointerId:id, button:0, clientY:250+y, preventDefault(){}
  })
  const key = (code,type='keydown') => window.dispatchEvent(Object.assign(new Event(type),{code}))
  const tilt = gamma => window.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta:0,gamma}))
  return {input, saved, pointer, button, key, tilt, read:(hz=60) => ({...input.sample(1/hz,100)})}
}

test('preferences recover from corrupt saves and preserve zero assist', () => {
  const clean = normalizeAnalog({deadZone:4, steerCurve:NaN, speedAssist:0, counterAssist:-1,
    lockAssist:Infinity, fixedPad:'false', leftHanded:true, padX:null, unknown:1})
  assert.equal(clean.deadZone,.24)
  assert.equal(clean.steerCurve,1.3)
  assert.equal(clean.speedAssist,0)
  assert.equal(clean.counterAssist,0)
  assert.equal(clean.lockAssist,1)
  assert.equal(clean.fixedPad,false)
  assert.equal(clean.leftHanded,true)
  assert.equal(clean.padX,.24)
  assert(!('unknown' in clean))
  assert.deepEqual(normalizeAnalog(JSON.parse(JSON.stringify(clean))),clean)
})

test('dead zone has hysteresis and sensitivity preserves full travel and symmetry', () => {
  assert.equal(analogAxis(.07,0,.08,1),0)
  assert(analogAxis(.07,.1,.08,1)>0)
  assert.equal(analogAxis(.07,-.1,.08,1),0)
  assert.equal(analogAxis(.04,.1,.08,1),0)
  assert(analogAxis(.5,0,.08,1.7)>analogAxis(.5,0,.08,.6))
  assert(analogAxis(.5,0,.08,1,1.8)<analogAxis(.5,0,.08,1,1))
  for (const gain of [.6,1,1.7]) for (const curve of [.85,1.3,2]) {
    let previous = 0
    for (let i=0;i<=120;i++) {
      const positive = analogAxis(i/100, previous, .08, gain, curve)
      assert(positive>=previous && positive<=1)
      assert(positive === -analogAxis(-i/100,-previous,.08,gain,curve))
      previous=positive
    }
    assert.equal(previous,1)
  }
})

for (const preset of ['sport','pro']) {
  test(preset+' keeps its origin past saturation, reverses across center and coasts on release', t => {
    const {pointer,read} = controls(t,{preset})
    for (const hz of [30,60,90,120]) {
      pointer('down')
      pointer('move',2,-3)
      assert.deepEqual(read(hz),neutral)
      pointer('move',31,-27)
      const half = read(hz)
      assert(half.steer>.3 && half.steer<.45 && half.throttle>.4 && half.throttle<.55)
      pointer('move',180,-180)
      assert.deepEqual(read(hz),{...neutral,steer:1,throttle:1})
      pointer('move',50,-60)
      const returning=read(hz)
      assert(returning.steer>0&&returning.steer<1&&returning.throttle===1&&!returning.nitro&&!returning.brake)
      pointer('move',0,0)
      assert.deepEqual(read(hz),neutral)
      pointer('move',-80,80)
      assert.deepEqual(read(hz),{...neutral,steer:-1,brake:1})
      pointer('up',50,-60)
      assert.deepEqual(read(hz),neutral)
    }
  })
}

test('400% pinned pad accepts wide starts and keeps an attainable steering throw', t => {
  const {pointer,read} = controls(t,{size:400,analog:{fixedPad:true,leftHanded:true}})
  pointer('down',120,-100)
  assert.deepEqual(read(),{...neutral,steer:1,throttle:1})
  pointer('cancel')
  assert.deepEqual(read(),neutral)
  pointer('down',-148,0)
  assert.deepEqual(read(),neutral)
  pointer('move',-43,93)
  assert.deepEqual(read(),{...neutral,steer:1,brake:1})
})

test('independent hold buttons never steal the steering finger or trigger implicit nitro', t => {
  const {pointer,button,read,input} = controls(t)
  pointer('down')
  pointer('move',29,-70)
  const driving=read()
  assert(driving.steer>0 && driving.throttle===1 && !driving.nitro)
  button('nitro','down')
  button('handbrake','down',0,3)
  button('handbrake','move',-30,3)
  assert.deepEqual(read(),{...driving,handbrake:.5,nitro:true})
  button('handbrake','cancel',-30,3)
  button('nitro','up')
  assert.deepEqual(read(),driving)
  input.clear()
  assert.deepEqual(read(),neutral)
})

test('keyboard and conventional buttons share independent pressure channels', t => {
  const {key,button,read} = controls(t,{mode:'touch',preset:'pro',drift:true})
  key('Space')
  key('KeyW')
  key('ArrowLeft')
  assert.deepEqual(read(),{...neutral,steer:-1,throttle:1,handbrake:1})
  key('ShiftLeft')
  key('KeyW','keyup')
  key('Space','keyup')
  button('gas','down')
  button('gas','move',-45)
  assert.deepEqual(read(),{...neutral,steer:-1,throttle:.25,nitro:true})
  button('gas','up')
  key('ShiftLeft','keyup')
  key('ArrowLeft','keyup')
  button('right','down')
  button('brake','down',0,3)
  button('brake','move',-15,3)
  assert.deepEqual(read(),{...neutral,steer:1,brake:.75})
  window.dispatchEvent(new Event('orientationchange'))
  assert.deepEqual(read(),neutral)
})

test('motion recenters and filters equivalent tilt intervals at different frame rates', async t => {
  const {input,tilt,button,read} = controls(t,{mode:'motion'})
  await input.motion(true)
  button('gas','down')
  const results=[]
  for (const hz of [30,60,90,120]) {
    input.recenter()
    tilt(4)
    assert.deepEqual(read(hz),{...neutral,throttle:1})
    tilt(14)
    for (let i=0;i<hz/5;i++) read(hz)
    results.push(input.sample(0,100).steer)
  }
  assert(results.every(value => value>0 && value<1 && Math.abs(results[0]-value)<1e-8))
  await input.motion(false)
})

test('Classic retains explicit boost gestures and legacy keys at 400%', t => {
  const {key,read,pointer} = controls(t,{preset:'classic',size:400,analog:{layout:2,fixedPad:true,pushNitro:true}})
  pointer('down')
  pointer('move',60,-44)
  assert.deepEqual(read(),{steer:1,boost:true,brake:false,nitro:true})
  pointer('up',60,-44)
  key('Space')
  assert.deepEqual(read(),{steer:0,boost:false,brake:true,nitro:false})
})

test('Old default gestures migrate once and overshoot cannot change pedals',t=>{
  const {pointer,read}=controls(t,{drift:true,analog:{fixedPad:false,pushNitro:true,driftPull:true}})
  pointer('down')
  for(const [x,y] of [[0,-60],[110,-160],[-95,-210],[25,-48]]){
    pointer('move',x,y)
    const a=read()
    assert.ok(a.throttle>.75&&!a.nitro&&!a.brake&&!a.handbrake)
  }
  pointer('move',85,120)
  assert.equal(read().brake,1)
  assert.equal(read().handbrake,0)
})

test('Short keyboard taps reach the next sample once, even with remapped keys and a held pedal',t=>{
  const {key,read}=controls(t,{mode:'touch',keys:createKeymap({KeyA:'KeyZ'})})
  const tap=code=>{key(code);key(code,'keyup')}
  key('ArrowUp')
  tap('KeyZ')
  assert.deepEqual(read(),{...neutral,steer:-1,throttle:1})
  assert.deepEqual(read(),{...neutral,throttle:1})
  key('ArrowUp','keyup')
  assert.deepEqual(read(),neutral)
  tap('KeyW');tap('ArrowRight')
  assert.deepEqual(read(),{...neutral,steer:1,throttle:1})
  assert.deepEqual(read(),neutral)
  tap('KeyA');tap('KeyS')
  assert.deepEqual(read(),{...neutral,brake:1})
  assert.deepEqual(read(),neutral)
})

test('Unobserved keyboard taps do not survive blur, pause or a cancelled hold',t=>{
  let active=true
  const {key,read,input}=controls(t,{mode:'touch',playing:()=>active})
  key('KeyW');window.dispatchEvent(new Event('blur'));key('KeyW','keyup')
  key('ArrowLeft');active=false;key('ArrowLeft','keyup');active=true
  key('KeyS');key('KeyS','keyup');input.clear()
  key('Space');key('Space','keyup');key('ShiftLeft');key('ShiftLeft','keyup')
  assert.deepEqual(read(),neutral)
})

test('Rapid steering taps survive between frames with a separate throttle finger',t=>{
  const {button,read}=controls(t,{mode:'touch'})
  button('gas','down',0,1)
  for(let i=0;i<60;i++){
    const side=i%2?'left':'right'
    button(side,'down',0,2)
    button(side,'up',0,2)
    assert.deepEqual(read(),{...neutral,steer:i%2?-1:1,throttle:1})
    assert.deepEqual(read(),{...neutral,throttle:1})
  }
  button('gas','up',0,1)
  button('right','down')
  button('right','cancel')
  assert.deepEqual(read(),neutral)
})

test('Anywhere is an explicit preference and never upgrades the old At touch layout',()=>{
  assert.equal(normalizeAnalog({layout:2,fixedPad:false}).anywherePad,false)
  const anywhere=normalizeAnalog({layout:2,anywherePad:true,fixedPad:true})
  assert.equal(anywhere.anywherePad,true)
  assert.equal(anywhere.fixedPad,false)
  assert.deepEqual(normalizeAnalog(JSON.parse(JSON.stringify(anywhere))),anywhere)
})

test('only a new touch-only profile starts on arrows with a fixed Thumb pad ready',()=>{
  const {control,analog}=firstRunTouchOptions(null,null,true)
  assert.equal(control,'touch')
  assert.equal(analog.anywherePad,false)
  assert.equal(analog.fixedPad,true)
  assert.equal(analog.driftPull,true)
  assert.equal(analog.pushNitro,true)
  assert.deepEqual(firstRunTouchOptions(null,null,false),{})
  assert.deepEqual(firstRunTouchOptions('{}',null,true),{})
  assert.deepEqual(firstRunTouchOptions('{"control":"wheel","analog":{"fixedPad":true,"pushNitro":false}}',null,true),{})
  assert.deepEqual(firstRunTouchOptions(null,'previous checkpoint',true),{})
})

test('stored Thumb layout, custom position and optional-gesture choices survive migration',()=>{
  const existing={control:'wheel',hudLayouts:{city:{}},analog:{
    layout:2,fixedPad:true,anywherePad:false,driftPull:false,pushNitro:false,
    padX:.36,padY:.18,steerSensitivity:1.55,leftHanded:true,wheelArc:true
  }}
  for(const [fixedPad,anywherePad] of [[true,false],[false,true],[false,false]]){
    const row={...existing,analog:{...existing.analog,fixedPad,anywherePad}}
    const update=resetThumbGesturesOnce(row)
    assert.deepEqual(Object.keys(update).sort(),['analog','thumbDefaultsRevision'])
    const after={...row,...update}
    assert.equal(after.control,'wheel')
    assert.equal(after.hudLayouts,existing.hudLayouts)
    assert.deepEqual(after.analog,row.analog)
    const changed={...after,analog:{...after.analog,anywherePad:false,fixedPad:true,pushNitro:true}}
    assert.deepEqual(resetThumbGesturesOnce(changed),{})
  }
  assert.deepEqual(resetThumbGesturesOnce({analog:{padX:.22,pushNitro:false}}).analog,{
    layout:2,fixedPad:true,anywherePad:false,driftPull:true,pushNitro:false,padX:.22
  })
})

test('the actual camera HUD keeps a fixed Thumb pad visible in chase and cockpit only when Thumb owns input',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const start=main.indexOf('function cameraControls(){'),end=main.indexOf('\nfunction sync(){',start)
  assert(start>=0&&end>start,'Find the shipping camera HUD controls')
  const hide=runInNewContext(`(view,mode,analog)=>{
    const nodes=new Map(),el=id=>{
      if(!nodes.has(id))nodes.set(id,{dataset:{},classList:{toggle(){}}})
      return nodes.get(id)
    }
    const saved={view,analog},wheel={},race={},drivingView=v=>v
    const inCabin=v=>v==='cockpit',visibleView=()=>view,control=()=>mode,choice=control
    ${main.slice(start,end)}
    cameraControls()
    return el('thumbGuide').hidden
  }`)
  for(const view of ['chase','cockpit'])assert.equal(hide(view,'thumb',{fixedPad:true}),false)
  assert.equal(hide('cockpit','thumb',{fixedPad:false,anywherePad:true}),true)
  for(const mode of ['touch','wheel','gamepad'])assert.equal(hide('cockpit',mode,{fixedPad:true}),true)
})
