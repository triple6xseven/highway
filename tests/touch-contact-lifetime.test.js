import test from 'node:test'
import assert from 'node:assert/strict'
import {createInput} from '../src/input.js'
import {RimInput} from '../src/rim-input.js'

function controls(t,{mode='thumb',rim=false,tricks=false}={}){
  const nodes=Object.fromEntries(['hud','thumbGuide','stick','left','right','gas','brake','handbrake','nitro','burnout'].map(id=>[id,
    Object.assign(new EventTarget(),{id,closest:()=>null,setPointerCapture(){throw Error('capture unavailable')},
      classList:{toggle(){},add(){},remove(){}},style:{setProperty(){}},getBoundingClientRect:()=>({width:0,height:0})})]))
  const win=Object.assign(new EventTarget(),{innerWidth:800,innerHeight:400})
  const doc=Object.assign(new EventTarget(),{getElementById:id=>nodes[id],elementFromPoint:()=>null,hidden:false})
  let playing=true
  nodes.hud.contains=node=>Object.values(nodes).includes(node)
  for(const [name,value] of Object.entries({window:win,screen:{},document:doc})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
  }
  const wheel=rim?new RimInput():null
  if(wheel){wheel.enabled=true;wheel.project(130,300,64,50,false,0)}
  const driver={x:0,v:0,alive:true,gear:1,dynamics:{longitudinal:0,lateral:0}}
  const input=createInput(()=>playing,()=>{},()=>{},()=>driver,()=>mode,()=>false,()=>false,()=>'sport',
    {analog:{layout:2,anywherePad:true},lookReturn:false},wheel,null,()=>tricks)
  function pointer(target,type,id,x,y,pointerType='touch',isPrimary=false){
    if(type==='pointerdown')win.dispatchEvent(Object.assign(new Event(type),{pointerId:id,button:0,pointerType,isPrimary,clientX:x,clientY:y}))
    const e=Object.assign(new Event(type),{pointerId:id,button:0,pointerType,isPrimary,clientX:x,clientY:y})
    if(target==='outside')win.dispatchEvent(e)
    else if(target==='hud')nodes.hud.dispatchEvent(e)
    else nodes[target]['on'+type](e)
  }
  function lastTouch(name,left=0){win.dispatchEvent(Object.assign(new Event(name),{touches:{length:left}}))}
  function key(type,code,repeat=false){win.dispatchEvent(Object.assign(new Event(type),{code,repeat}))}
  return {input,wheel,pointer,lastTouch,key,doc,win,driver,play(on){playing=on},allow(on){tricks=on},
    read(locked=false){const axes=input.sample(1/60);if(locked)axes.throttle=1;input.burnout(axes);return {...axes}}}
}

for(const terminal of ['pointerup','pointercancel','touchend','touchcancel']){
  test('camera releases its finger on off-HUD '+terminal+' without snapping the held view',t=>{
    const {input,pointer,lastTouch}=controls(t,{mode:'touch'})
    pointer('hud','pointerdown',4,300,70)
    pointer('hud','pointermove',4,380,70)
    assert.equal(input.look.id,4)
    const angle=input.look.horizontal
    assert.notEqual(angle,0)
    if(terminal.startsWith('pointer'))pointer('outside',terminal,4,392,70)
    else lastTouch(terminal)
    assert.equal(input.look.id,null)
    assert.equal(input.look.horizontal,angle)
    pointer('hud','pointerdown',5,300,70)
    assert.equal(input.look.id,5,'the next orbit must start without switching camera')
  })
}

for(const rim of [false,true]){
  test('losing '+(rim?'wheel':'thumb')+' capture does not end an independent camera gesture',t=>{
    const {input,wheel,pointer,read}=controls(t,{rim})
    pointer('hud','pointerdown',2,130,300)
    pointer('hud','pointermove',2,180,255)
    assert(read().steer>0)
    assert(input.manualDriveActive(), 'a captured stick or wheel owns the drive')
    pointer('hud','pointerdown',6,510,60)
    assert.equal(input.look.id,6)
    pointer('hud','pointermove',6,460,80)
    const angle=input.look.horizontal
    pointer('outside','pointercancel',2,801,-10)
    assert.equal(read().steer,0)
    assert(!input.manualDriveActive(), 'the independent camera finger is not a steering control')
    if(wheel)assert.equal(wheel.id,null)
    assert.equal(input.look.id,6)
    assert.equal(input.look.horizontal,angle)
    pointer('hud','pointermove',6,440,80)
    assert.notEqual(input.look.horizontal,angle)
  })
}

test('last touch fallback only releases touch, not a held mouse pedal or pencil camera',t=>{
  const {input,pointer,lastTouch,read}=controls(t,{mode:'touch'})
  pointer('gas','pointerdown',1,710,310,'mouse')
  pointer('hud','pointerdown',21,260,50,'pen')
  pointer('brake','pointerdown',8,620,330)
  assert.equal(read().brake,1)
  lastTouch('touchcancel',1)
  assert.equal(read().brake,1,'another touch still exists: do not infer which pointer ended')
  lastTouch('touchcancel')
  assert.equal(read().brake,0)
  assert.equal(read().throttle,1)
  assert.equal(input.look.id,21)
  pointer('outside','pointerup',21,300,0,'pen')
  pointer('gas','pointerup',1,710,310,'mouse')
  assert.equal(read().throttle,0)
})

test('hot restart preserves an intentionally held touch accelerator but not its ended contact',t=>{
  const {input,pointer,lastTouch,read}=controls(t,{mode:'touch'})
  pointer('gas','pointerdown',11,710,310)
  assert.equal(read().throttle,1)
  assert(input.manualDriveActive())
  input.restart()
  assert.equal(read().throttle,1)
  assert(input.manualDriveActive(), 'the actual contact survives the hot restart')
  lastTouch('touchcancel')
  assert(!input.manualDriveActive())
  assert.equal(read().throttle,0)
})

for(const method of ['restart','recover']){
  test(method+' preserves the live steering contact, not released taps or other touch pedals',t=>{
    const {input,pointer,read}=controls(t,{mode:'touch'})
    pointer('left','pointerdown',31,75,310)
    pointer('gas','pointerdown',32,710,310)
    pointer('gas','pointermove',32,710,280)
    pointer('nitro','pointerdown',34,660,270)
    // An unconsumed tap in the opposite direction must not survive.
    pointer('right','pointerdown',35,220,310)
    pointer('right','pointerup',35,220,310)
    input[method]()
    const state=read()
    assert.equal(state.steer,-1)
    assert.equal(state.nitro,false)
    assert.equal(state.throttle,method==='restart'?.5:0,'Restart keeps current pressure; recovery does not preserve gas')
    // The restart finger can leave first without changing the steering owner.
    pointer('outside','pointerup',41,510,200)
    assert.equal(read().steer,-1)
    pointer('left','pointerup',31,75,310)
    assert.equal(read().steer,0)
    pointer('gas','pointercancel',32,710,280)
    assert.equal(read().throttle,0)
  })
}

test('keyboard steering keeps its physical key until keyup but ordinary clear drops it',t=>{
  const {input,key,read}=controls(t,{mode:'touch'})
  key('keydown','ArrowRight')
  input.restart()
  assert.equal(read().steer,1)
  input.recover()
  key('keyup','ArrowRight')
  assert.equal(read().steer,0)
  key('keydown','ArrowLeft')
  input.clear()
  assert.equal(read().steer,0)
})

test('release before the first post-reset sample does not replay a pre-reset contact',t=>{
  const {input,pointer,read}=controls(t,{mode:'touch'})
  pointer('right','pointerdown',50,220,310)
  input.restart()
  pointer('right','pointerup',50,220,310)
  assert.equal(read().steer,0)
})

for(const end of ['pointerup','pointercancel','lostpointercapture']){
  test('manual drive ownership ends on '+end+' even before a tap is sampled',t=>{
    const {input,pointer,read}=controls(t,{mode:'touch'})
    assert(!input.manualDriveActive())
    pointer('gas','pointerdown',60,710,310)
    assert(input.manualDriveActive())
    pointer('gas',end,60,710,310)
    assert(!input.manualDriveActive())
    assert.equal(read().throttle,end==='pointerup'?1:0,'normal tap buffering is unchanged')
  })
}

test('only actual held drive keys count, until release or focus loss',t=>{
  const {input,key}=controls(t,{mode:'touch'})
  key('keydown','KeyJ')
  assert(!input.manualDriveActive())
  key('keydown','ArrowLeft')
  assert(input.manualDriveActive())
  key('keyup','ArrowLeft')
  assert(!input.manualDriveActive())
  key('keydown','ArrowRight')
  assert(input.manualDriveActive())
  window.dispatchEvent(new Event('blur'))
  assert(!input.manualDriveActive())
})


test('a successful paused restart preserves just the genuinely held accelerator and its pressure',t=>{
  const {input,play,pointer,read,lastTouch}=controls(t,{mode:'touch'})
  pointer('gas','pointerdown',11,710,310)
  pointer('gas','pointermove',11,710,280)
  pointer('left','pointerdown',21,90,280)
  pointer('nitro','pointerdown',31,700,245)
  pointer('brake','pointerdown',41,630,310)
  assert.equal(read().throttle,.5)
  input.pauseHeldPedals()
  play(false)
  assert.equal(read().throttle,0)
  assert(!input.manualDriveActive(),'paused presses cannot drive')
  // Only the non-driving touch is released to activate Pause/Restart.
  pointer('outside','pointerup',100,500,200)
  lastTouch('touchend',1)
  assert.equal(input.withHeldPedalRestart(()=>{
    play(true)
    input.clear() // resuming does not re-enable the physical contact itself
    assert.equal(read().throttle,0)
    input.restart()
    return true
  }),true)
  const state=read()
  assert.equal(state.throttle,.5)
  assert.equal(state.brake,0)
  assert.equal(state.steer,0)
  assert.equal(state.nitro,false)
  pointer('outside','pointerup',11,710,280)
  assert.equal(read().throttle,0)
})

for(const terminal of ['pointerup','pointercancel','lostpointercapture','touchend','touchcancel','key-release',
  'blur','pagehide','orientationchange','visibilitychange','normal-resume','failed','not-playing','async']){
  test('paused Restart refuses to revive a pedal after '+terminal,t=>{
    const {input,play,pointer,lastTouch,key,read,win,doc}=controls(t,{mode:'touch'})
    if(terminal==='key-release')key('keydown','ArrowUp')
    else pointer('gas','pointerdown',11,710,310)
    input.pauseHeldPedals()
    play(false)
    if(terminal==='lostpointercapture')pointer('gas',terminal,11,710,310)
    else if(terminal.startsWith('pointer'))pointer('outside',terminal,11,710,310)
    else if(terminal.startsWith('touch'))lastTouch(terminal)
    else if(terminal==='key-release')key('keyup','ArrowUp')
    else if(terminal==='visibilitychange'){
      doc.hidden=true
      doc.dispatchEvent(new Event(terminal))
      doc.hidden=false
    }else if(['blur','pagehide','orientationchange'].includes(terminal))win.dispatchEvent(new Event(terminal))
    else if(terminal==='normal-resume')input.clear()
    input.withHeldPedalRestart(()=>{
      play(terminal!=='not-playing')
      input.clear()
      if(terminal==='async')return Promise.resolve(true)
      return terminal!=='failed'
    })
    play(true)
    assert.equal(read().throttle,0)
    // An expired restart can never recover a stale snapshot on a retry.
    input.withHeldPedalRestart(()=>true)
    assert.equal(read().throttle,0)
  })
}

test('a real release during the synchronous restart cannot become a buffered tap',t=>{
  const {input,play,pointer,read}=controls(t,{mode:'touch'})
  pointer('gas','pointerdown',17,710,310)
  input.pauseHeldPedals()
  play(false)
  input.withHeldPedalRestart(()=>{
    play(true)
    input.clear()
    pointer('outside','pointerup',17,710,310)
    return true
  })
  assert.equal(read().throttle,0)
})

for(const mode of ['touch','thumb','wheel','motion']){
  test('single burnout hold owns neither steering nor throttle after '+mode+' release',t=>{
    const {pointer,key,input,read}=controls(t,{mode,tricks:true})
    key('keydown','ArrowLeft')
    pointer('burnout','pointerdown',1,335,220)
    let axes=read();assert.deepEqual([axes.steer,axes.throttle,axes.brake,axes.handbrake,axes.nitro],[-1,1,1,0,false])
    pointer('burnout','pointerup',1,335,220)
    axes=read();assert.deepEqual([axes.steer,axes.throttle,axes.brake],[-1,0,0])
    key('keydown','KeyW');key('keydown','KeyE')
    assert.equal(read().brake,1)
    key('keyup','KeyE')
    axes=read();assert.deepEqual([axes.steer,axes.throttle,axes.brake],[-1,1,0])
    key('keyup','KeyW')
    pointer('burnout','pointerdown',2,335,220);read(true)
    pointer('outside','pointercancel',2,335,220)
    assert.equal(read(true).throttle,1,'an intentional gas latch is still owned by the driver')
    input.clear()
    assert(!input.manualDriveActive())
  })
}

test('burnout never arms from an at-speed press or survives invalid modes, hidden page or a hot reset',t=>{
  const {input,win,doc,key,read,allow,driver,pointer,lastTouch}=controls(t,{mode:'touch',tricks:true})
  const d=driver.dynamics
  d.lateral=12 // highway forward speed is zero but the car is still sliding
  key('keydown','KeyE');d.lateral=0
  assert.equal(read().throttle,0)
  key('keyup','KeyE');key('keydown','KeyE')
  assert.equal(read().brake,1)
  d.lateral=7.1;assert.equal(read().brake,0);d.lateral=0;assert.equal(read().throttle,0)
  for(const stop of [
    ()=>{allow(false);read();allow(true)},()=>win.dispatchEvent(new Event('blur')),
    ()=>win.dispatchEvent(new Event('pagehide')),()=>{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.hidden=false},
    ()=>input.restart(),()=>input.recover(),()=>input.pauseHeldPedals(),
    ()=>lastTouch('touchcancel'),()=>pointer('burnout','lostpointercapture',5,300,220)
  ]){
    pointer('burnout','pointerdown',5,300,220)
    assert.equal(read().brake,1)
    stop()
    assert.equal(read().throttle,0)
    assert.equal(read().brake,0)
  }
  allow(false);key('keydown','KeyE');allow(true)
  assert.equal(read().brake,0,'no pending input carried from an ineligible mode')
})

test('a fresh primary touch replaces a stale thumb contact without needing a tab switch',t=>{
  const {input,pointer,read}=controls(t)
  pointer('hud','pointerdown',70,130,300,'touch',true)
  pointer('hud','pointermove',70,195,255)
  assert(read().steer>0)
  // Browser released the actual contact but its terminal events were lost.
  pointer('hud','pointerdown',71,240,300,'touch',true)
  pointer('hud','pointermove',71,165,255)
  assert(read().steer<0,'a new thumb gesture must not remain blocked by old steering')
  pointer('hud','pointerup',71,165,255)
  assert(!input.manualDriveActive())
})

test('old touch brake is cancelled before a fresh primary accelerator; held mouse and keys survive',t=>{
  const {input,pointer,key,read}=controls(t,{mode:'touch'})
  key('keydown','ArrowLeft')
  pointer('nitro','pointerdown',51,600,300,'mouse',true)
  pointer('brake','pointerdown',61,650,300,'touch',true)
  assert.equal(read().brake,1)
  pointer('gas','pointerdown',62,700,300,'touch',true)
  const state=read()
  assert.equal(state.brake,0,'a missed touch release cannot permanently block gas')
  assert.equal(state.throttle,1)
  assert.equal(state.steer,-1)
  assert(state.nitro)
  pointer('gas','pointercancel',62,700,300)
  pointer('nitro','pointerup',51,600,300,'mouse')
  key('keyup','ArrowLeft')
  assert(!input.manualDriveActive())
})

test('a stale touch release delivered on HUD in the window capture path does not need bubbling',t=>{
  const {input,pointer,read,win}=controls(t)
  pointer('hud','pointerdown',70,130,300,'touch',true)
  pointer('hud','pointermove',70,195,255)
  assert(read().steer>0)
  // Another HUD listener prevents the terminal event from reaching our HUD listener.
  const e=Object.assign(new Event('pointerup'),{pointerId:70,button:0,pointerType:'touch',clientX:195,clientY:255})
  Object.defineProperty(e,'target',{value:document.getElementById('hud')})
  win.dispatchEvent(e)
  assert(!input.manualDriveActive())
  pointer('hud','pointerdown',71,240,300,'touch',true)
  pointer('hud','pointermove',71,165,255)
  assert(read().steer<0)
})

test('a fresh secondary touch does not cancel an independent live primary pedal',t=>{
  const {pointer,read}=controls(t,{mode:'touch'})
  pointer('brake','pointerdown',80,630,300,'touch',true)
  pointer('gas','pointerdown',81,700,300,'touch',false)
  const state=read()
  assert.equal(state.brake,1)
  assert.equal(state.throttle,1)
  pointer('brake','pointerup',80,630,300,'touch')
  assert.equal(read().throttle,1)
})

test('a fresh primary contact retires a stale parked touch accelerator',t=>{
  const {input,pointer,read,play}=controls(t,{mode:'touch'})
  pointer('gas','pointerdown',80,700,300,'touch',true)
  input.pauseHeldPedals()
  play(false)
  // New sole touch activates a paused Retry UI; the prior contact is gone.
  pointer('outside','pointerdown',90,500,130,'touch',true)
  input.withHeldPedalRestart(()=>{play(true);return true})
  assert.equal(read().throttle,0)
})
