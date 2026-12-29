import test from 'node:test'
import assert from 'node:assert/strict'
import {createInput} from '../src/input.js'
import {RimInput} from '../src/rim-input.js'
import {burnoutContact,burnoutRide,manualDonutRide} from '../src/burnout-control.js'
import {burnoutScrub,lineLock} from '../src/physics/burnout.js'
import {Race} from '../src/race.js'
import {Arcade} from '../src/arcade.js'
import {Drift} from '../src/drift.js'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {chooseDrive} from '../src/physics/session.js'
import {startPass,activatePass,passCommand,stepPass} from '../src/touge-run.js'
import {MountainMatch,packDrive} from '../src/tandem.js'
import {startLesson,activateLesson} from '../src/academy.js'
import {setWeather} from '../src/conditions.js'

function controls(t,{mode='thumb',rim=false,tricks=false,manualTricks=()=>tricks,game=null,permission=null}={}){
  function node(id,action){
    const classes=new Set()
    return Object.assign(new EventTarget(),{id,dataset:action?{hudAction:action}:{},closest:()=>null,setPointerCapture(){throw Error('capture unavailable')},
      classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name)},add(name){classes.add(name)},remove(name){classes.delete(name)},contains(name){return classes.has(name)}},
      style:{setProperty(){}},getBoundingClientRect:()=>({width:0,height:0})})
  }
  const nodes=Object.fromEntries(['hud','thumbGuide','stick','left','right','gas','brake','handbrake','nitro','burnout'].map(id=>[id,node(id)]))
  nodes.hud.querySelectorAll=selector=>Object.values(nodes).filter(n=>selector==='[data-hud-action="'+n.dataset.hudAction+'"]')
  function copy(action,n=1){
    const id=action+'--copy-'+n,button=nodes[id]=node(id,action)
    nodes.hud.dispatchEvent(new CustomEvent('hudcontroladded',{detail:{button,action}}))
    return id
  }
  function removeCopy(id){
    const button=nodes[id],action=button.dataset.hudAction
    nodes.hud.dispatchEvent(new CustomEvent('hudcontrolremoved',{detail:{button,action}}))
    delete nodes[id]
  }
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
  const driver=game?.player??{x:0,v:0,alive:true,gear:1,dynamics:{longitudinal:0,lateral:0}}
  let owner=driver,preset=game?.handling??'sport',context=[]
  const input=createInput(()=>playing,()=>{},()=>{},()=>owner,()=>mode,()=>false,()=>false,()=>preset,
    {analog:{layout:2,anywherePad:true},lookReturn:false},wheel,null,()=>tricks&&(!permission||permission(game)),manualTricks,()=>context)
  function pointer(target,type,id,x,y,pointerType='touch',isPrimary=false){
    if(type==='pointerdown')win.dispatchEvent(Object.assign(new Event(type),{pointerId:id,button:0,pointerType,isPrimary,clientX:x,clientY:y}))
    const e=Object.assign(new Event(type),{pointerId:id,button:0,pointerType,isPrimary,clientX:x,clientY:y})
    if(target==='outside')win.dispatchEvent(e)
    else if(target==='hud')nodes.hud.dispatchEvent(e)
    else nodes[target]['on'+type](e)
  }
  function lastTouch(name,left=0){win.dispatchEvent(Object.assign(new Event(name),{touches:{length:left}}))}
  function key(type,code,repeat=false){win.dispatchEvent(Object.assign(new Event(type),{code,repeat}))}
  return {input,wheel,pointer,lastTouch,key,doc,win,driver,nodes,copy,removeCopy,replaceOwner(value){owner=value},preset(value){preset=value},context(value){context=value},
    play(on){playing=on},allow(on){tricks=on},
    read(locked=false,dt=1/60){const axes=input.sample(dt);if(locked)axes.throttle=1;input.burnout(axes);return {...axes}}}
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

test('two duplicate burnout contacts own one canonical action; removal cancels just its instance',t=>{
  const {pointer,read,copy,removeCopy,nodes,input}=controls(t,{mode:'touch',tricks:true})
  const a=copy('burnout'),b=copy('burnout',2)
  pointer(a,'pointerdown',10,200,300);pointer(b,'pointerdown',11,300,300)
  assert.equal(read().brake,1)
  assert(nodes.burnout.classList.contains('active'))
  assert(nodes[b].classList.contains('active'))
  pointer(a,'pointerup',10,200,300)
  assert.equal(read().brake,1)
  removeCopy(a)
  assert.equal(read().brake,1,'retiring an unrelated instance preserves the live hold')
  pointer('gas','pointerdown',12,650,300)
  removeCopy(b)
  assert.deepEqual([read().throttle,read().brake],[1,0],'gas retains its independent owner')
  pointer('gas','pointerup',12,650,300)
  assert.equal(read().throttle,0)
  assert(!input.manualDriveActive())
})

test('retiring a copied gas button cannot resurrect it in the paused pass restart path',t=>{
  const {pointer,read,copy,removeCopy,input,play}=controls(t,{mode:'touch',tricks:true})
  const a=copy('gas')
  pointer(a,'pointerdown',7,200,300)
  assert.equal(read().throttle,1)
  input.pauseHeldPedals();play(false)
  removeCopy(a)
  assert.equal(input.withHeldPedalRestart(()=>{play(true);return true}),true)
  assert.equal(read().throttle,0)
})

test('a same-frame owner, locked guest preset, or non-axes command change cuts old dedicated hold',t=>{
  const {pointer,read,replaceOwner,preset,driver,input,allow,context}=controls(t,{mode:'touch',tricks:true})
  const neutral=()=>assert.deepEqual([read().throttle,read().brake],[0,0])
  pointer('burnout','pointerdown',1,335,220);assert.equal(read().brake,1)
  replaceOwner({...driver,dynamics:{...driver.dynamics}});neutral()
  replaceOwner(driver);neutral()
  pointer('burnout','pointerdown',2,335,220);assert.equal(read().brake,1)
  preset('pro');neutral();preset('sport');neutral()
  pointer('burnout','pointerdown',3,335,220);assert.equal(read().brake,1)
  input.burnout({steer:0,throttle:0,brake:0,handbrake:0,nitro:false});neutral()
  pointer('burnout','pointerdown',4,335,220);assert.equal(read().brake,1)
  allow(false);neutral();allow(true);neutral()
  const sameMatch={}
  context([sameMatch,false,0])
  pointer('burnout','pointerdown',5,335,220);assert.equal(read().brake,1)
  context([sameMatch,true,1]);neutral()
  context([sameMatch,false,0]);neutral()
})

test('expanded explicit permission does not reinterpret online manual handbrake and gas',t=>{
  const {key,pointer,read}=controls(t,{mode:'touch',tricks:true,manualTricks:()=>false})
  key('keydown','ArrowLeft');key('keydown','KeyW');key('keydown','Space')
  for(let i=0;i<60;i++){
    const c=read()
    assert.deepEqual([c.steer,c.throttle,c.brake,c.handbrake],[-1,1,0,1])
  }
  pointer('burnout','pointerdown',13,335,220)
  assert.deepEqual([read().brake,read().handbrake],[0,1],'explicit hold respects the actual handbrake')
  key('keyup','Space')
  assert.equal(read().brake,1,'release only handbrake to use still-held dedicated button')
  pointer('burnout','pointercancel',13,335,220)
  assert.deepEqual([read().throttle,read().brake],[1,0])
})

// Real source feedback from the original constructors/travel, not injected
// yaw, wheel speed, position, score, or a separately implemented solver.
const dt=1/120,neutral={steer:0,throttle:0,brake:0,handbrake:0,nitro:false}
const stoppedBrake={...neutral,brake:1},heldBurn={...stoppedBrake,throttle:1}
function modernRace(game,preset='sport'){
  assert(chooseDrive(game,preset));return game
}
function cityRide(preset='sport',guest=false,ridge=false){
  const rules={physics:preset},match=guest?{host:false,rules,drivers:[]}:null
  const g=new City(8274,31,preset,null,{},match,guest?{host:false,rules}:null)
  if(ridge){const gate=climbs[0];assert(g.travel(gate.id,0,ridgePoint(gate,crest-200)))}
  else assert(g.travel('drift',0,{x:-480,z:190,azimuth:0}))
  return g
}
function mountainGuest(preset,direction){
  const match=new MountainMatch(8274,{length:-4,direction,physics:preset,challenge:false},
    false,{variant:2},0,()=>true,()=>{})
  const g=new Drift(8274,31);match.setup(g);return g
}
function passRide(event,direction,preset){
  const g=new Drift(8274,31);assert(startPass(g,event,direction,{preset}));return g
}
function driveStep(g,command){
  if(g.lesson&&!activateLesson(g,command))return
  if(g.pass&&!activatePass(g,command))return
  if(g.match?.mountain)g.match.advance(g,command)
  else g.step(dt,g.pass?passCommand(g,command):command)
  if(g.pass)stepPass(g)
}
const routeFactories=[
  ['Solo Race',()=>modernRace(new Race(8274,31))],
  ['Guest Race / locked Pro',()=>{const g=new Race(8274,31,{seat:1,traffic:false});g.match={host:false,rules:{physics:'pro'}};return modernRace(g,'pro')}],
  ['Free Roam',()=>modernRace(new Arcade(8274,31))],
  ['Drift',()=>modernRace(new Drift(8274,31))],
  ['Academy',()=>{const g=modernRace(new Drift(8274,31));assert(startLesson(g,0));return g}],
  ['Connected City ridge',()=>cityRide('sport',false,true)]
]
for(const preset of ['sport','pro','noobies','adrenaline','downhill']){
  routeFactories.push(['City '+preset,()=>cityRide(preset)])
  routeFactories.push(['City guest '+preset,()=>cityRide(preset,true)])
}
for(const direction of [-1,1])for(const preset of ['sport','pro','noobies']){
  routeFactories.push(['Downhill guest '+preset+' '+direction,()=>mountainGuest(preset,direction)])
  for(const event of ['practice','attack'])routeFactories.push(['Pass '+event+' '+preset+' '+direction,()=>passRide(event,direction,preset)])
}
for(const [name,make] of routeFactories)test(name+' dedicated hold delivers original brake/drive force and releases without a new physics path',t=>{
  const g=make(),manual=make()
  setWeather(g,'clear');setWeather(manual,'clear')
  const inputFixture=controls(t,{mode:'touch',tricks:true,game:g,permission:burnoutRide,manualTricks:()=>manualDonutRide(g,g instanceof Arcade)})
  const {pointer,read}=inputFixture
  // Rolling constructors start at speed; a premature stunt press must not
  // stage itself on the way down. Physically brake to the qualified crawl.
  if(!burnoutContact(g.player)){
    pointer('burnout','pointerdown',1,335,220)
    assert.deepEqual(read(false,dt),neutral)
  }
  for(let n=0;n<1000&&!burnoutContact(g.player)&&g.player.alive;n++){
    driveStep(g,stoppedBrake);driveStep(manual,stoppedBrake)
  }
  assert(burnoutContact(g.player),'must reach real grounded crawl')
  assert.deepEqual(g.player,manual.player)
  assert.deepEqual(read(false,dt),neutral,'the earlier fast press cannot re-arm')
  pointer('burnout','pointerup',1,335,220)
  pointer('burnout','pointerdown',2,335,220)
  let slip=0,lock=0,steps=0
  const preset=g.handling
  for(let i=0;i<240&&burnoutContact(g.player,true)&&burnoutRide(g);i++){
    const c=read(false,dt)
    assert.deepEqual(c,heldBurn,'same command a driver holding both real pedals delivers')
    lock=Math.max(lock,lineLock(g.player,g.player.dynamics,g.surface,c))
    driveStep(g,c);driveStep(manual,heldBurn)
    if(g.match?.mountain)assert.equal(g.match.inputs[(g.match.local-1)%360],packDrive(heldBurn))
    assert.deepEqual(g.player,manual.player,'native wheel force, motion, and contact are the real same-path result')
    assert.equal(g.score,manual.score)
    slip=Math.max(slip,Math.abs(burnoutScrub(g.player)))
    steps++
  }
  assert(steps>0&&slip>.5&&lock>.8,name+' real driven-axle slip '+slip)
  assert.equal(g.handling,preset,'never select another handling to make a stunt possible')
  pointer('burnout','pointercancel',2,335,220)
  const c=read(false,dt)
  assert.deepEqual(c,neutral)
  driveStep(g,c);driveStep(manual,neutral)
  assert.deepEqual(g.player,manual.player)
})
// Dedicated hold plus an actual steering input creates the same ongoing
// turn as replaying the ordinary generated command stream; no score or
// angular velocity is supplied by the UI. The solver may still cap/recover
// a turn or refuse a narrow road, so only qualify physical full rotations
// on the two known free-driving source setups.
for(const [name,make] of [['City Sport',()=>cityRide('sport')],['Free Roam Pro',()=>modernRace(new Arcade(8274,16),'pro')]])
  for(const direction of [-1,1])test(name+' real held donut '+direction,t=>{
    const g=make(),manual=make(),fixture=controls(t,{mode:'touch',tricks:true,game:g,permission:burnoutRide})
    const {pointer,key,read}=fixture
    setWeather(g,'clear');setWeather(manual,'clear')
    key('keydown',direction<0?'ArrowLeft':'ArrowRight')
    pointer('burnout','pointerdown',3,335,220)
    const p=g.player;let rotation=0
    for(let i=0;i<1440;i++){
      const before=g.city?p.azimuth:p.yaw,c=read(false,dt)
      driveStep(g,c);driveStep(manual,c)
      const delta=(g.city?p.azimuth:p.yaw)-before
      rotation+=Math.atan2(Math.sin(delta),Math.cos(delta))
    }
    assert(rotation*direction>2*Math.PI,name+' measured physical rotation '+rotation)
    assert.deepEqual(g.player,manual.player)
    pointer('outside','pointercancel',3,335,220)
    const c=read(false,dt)
    assert.deepEqual([c.steer,c.throttle,c.brake],[direction,0,0],'real steering remains after release')
  })
