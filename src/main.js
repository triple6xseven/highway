import { makeWorld } from './world.js'
import { Race } from './race.js'
import { Radio } from './audio.js'
import { createInput } from './input.js'

const el=id=>document.getElementById(id)
const text=(node,value)=>{if(node.textContent!==String(value))node.textContent=value}
const click=(id,fn)=>el(id).addEventListener('click',fn)
const distance=s=>Math.floor(s).toLocaleString('en-US')+' m'
const prefKey='highway.afterglow.v1'
const coarse=matchMedia('(pointer:coarse)').matches
const saved={best:0,quality:'auto',view:'chase',smooth:matchMedia('(prefers-reduced-motion: reduce)').matches,
  meter:false,music:true,effects:true,sensitivity:100}
try { Object.assign(saved,JSON.parse(localStorage.getItem(prefKey)||'{}')) }catch{}
function save(){try{localStorage.setItem(prefKey,JSON.stringify(saved))}catch{}}
let noticeTimer
function notify(message,ms=2450){
  text(el('notice'),message)
  el('notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{el('notice').hidden=true},ms)
}

let world, phase='menu', race=new Race(), motion=false, lost=false
let acc=0, flow=0, combo=0, sincePass=100, last=0, idleTime=0, frames=0, elapsed=0
let recordAtStart=0, nextSave=0, alone=false
const radio=new Radio()
const playing=()=>phase==='drive'
const input=createInput(playing,notify,on=>{motion=on;sync()})
const label=[...el('names').children]
const spd=el('speed').querySelector('b')
const streak=el('flow').querySelector('b')
const fps=el('fps')

function sync(){
  text(el('best'),distance(saved.best))
  for(const id of ['music','effects','smooth','meter'])el(id).setAttribute('aria-pressed',String(saved[id]))
  for(const id of ['quality','controls']){
    for(const button of el(id).children){
      const value=id==='quality'?saved.quality:motion?'motion':'touch'
      button.setAttribute('aria-pressed',String(button.dataset.value===value))
    }
  }
  el('sensor').hidden=!motion
  el('sensitivity').value=saved.sensitivity
  text(el('camera').querySelector('b'),saved.view==='chase'?'Chase':'Cockpit')
  text(el('steering').querySelector('b'),motion?'Motion':coarse?'Touch':'Keys')
  el('steering').querySelector('use').setAttribute('href',motion?'#i-phone':'#i-wheel')
  el('sound').querySelector('use').setAttribute('href',saved.music||saved.effects?'#i-sound':'#i-muted')
  el('sound').setAttribute('aria-label',saved.music||saved.effects?'Mute sound':'Enable sound')
  el('speed').hidden=saved.view==='cockpit'
  fps.hidden=!saved.meter
  text(el('guide'),motion?'Hold steady at the start. Tilt to steer. Touch arrows override tilt. Gas adds speed, Brake slows you down.':
    coarse?'Hold the arrows to steer. Release to straighten. Cruise is automatic. Hold Gas for speed or Brake to slow down.':
    'A / D or ← / → to steer. Auto cruise. W / ↑ for gas, S / ↓ or Space to brake. C changes camera. Esc pauses.')
  radio.set(saved.music,saved.effects)
}
function screenChange(next){
  phase=next
  input.clear()
  el('menu').hidden=next!=='menu' && next!=='settings'
  el('menu').inert=next!=='menu'
  el('hud').hidden=!playing()
  el('veil').hidden=next==='menu'||playing()
  el('options').hidden=next!=='settings'&&next!=='pause'
  el('results').hidden=next!=='results'
  el('pauseButtons').hidden=next!=='pause'
  text(el('optsTitle'),next==='pause'?'Paused':'Settings')
  el('options').scrollTop=0
  last=0
  frames=elapsed=0
  idleTime=.12
  if(!playing())radio.tick(0,race.player,flow,false)
  document.activeElement?.blur()
  sync()
}
function persist(){
  if(race.player.s>saved.best){saved.best=race.player.s;save()}
}
function begin(){
  if(!world||lost)return
  radio.unlock()
  race=new Race(crypto.getRandomValues(new Uint32Array(1))[0])
  recordAtStart=saved.best
  nextSave=200
  alone=false
  acc=combo=flow=0
  sincePass=100
  input.recenter()
  el('notice').hidden=true
  screenChange('drive')
  hud()
}
function pause(){
  if(!playing())return
  persist()
  screenChange('pause')
}
function resume(){
  if(phase!=='pause'||lost)return
  radio.unlock()
  input.recenter()
  screenChange('drive')
}
function home(){
  race=new Race()
  flow=0
  screenChange('menu')
}
function finish(){
  const p=race.player
  persist()
  const standings=race.finish()
  const rank=standings.indexOf(p)
  const crash={rail:'Guardrail',rival:'Rival contact',traffic:'Traffic contact'}[p.cause]
  text(el('cause'),crash+' · '+Math.round(p.impactSpeed*3.6)+' km/h')
  text(el('resultsTitle'),rank===0?'Victory':p.s>recordAtStart?'New best':'Run over')
  const rows=standings.map((car,i)=>{
    const row=document.createElement('div')
    if(car===p)row.className='you'
    const score=document.createElement('b')
    text(score,distance(car.s))
    row.append('0'+(i+1)+'   '+car.name,score)
    return row
  })
  el('standings').replaceChildren(...rows)
  radio.crash()
  screenChange('results')
}
function camera(){
  saved.view=saved.view==='chase'?'cockpit':'chase'
  save()
  sync()
}
click('start',begin)
click('retry',begin)
click('back',home)
click('home',home)
click('pause',pause)
click('settings',()=>screenChange('settings'))
click('close',()=>phase==='pause'?resume():screenChange('menu'))
click('resume',resume)
click('camera',camera)
click('switchView',camera)
click('steering',()=>input.motion(!motion))
click('center',()=>{input.recenter();notify('Hold steady. Center reset.')})
el('sensitivity').oninput=e=>{saved.sensitivity=+e.target.value;save()}
for(const button of el('controls').children)button.onclick=()=>input.motion(button.dataset.value==='motion')
for(const button of el('quality').children)button.onclick=()=>{
  const q=button.dataset.value
  if(q===saved.quality)return
  saved.quality=q
  world?.setQuality(q)
  save()
  sync()
}
for(const id of ['music','effects','meter','smooth','sound'])click(id,()=>{
  if(id==='sound')saved.music=saved.effects=!(saved.music||saved.effects)
  else saved[id]=!saved[id]
  save()
  sync()
  if(id==='music'||id==='effects'||id==='sound')radio.unlock()
})
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Escape'){
    if(playing())pause()
    else if(phase==='pause')resume()
    else if(phase==='settings')screenChange('menu')
  }
  if(e.code==='KeyC'&&(playing()||phase==='menu'))camera()
  if(e.code==='Enter'&&document.activeElement===document.body&&(phase==='menu'||phase==='results'))begin()
})
window.addEventListener('blur',pause)
function hide(){
  pause()
  radio.suspend()
}
window.addEventListener('pagehide',hide)
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();last=0})

function run(dt){
  const step=1/120
  const p=race.player
  const state=input.sample(dt,saved.sensitivity)
  acc+=dt
  while(acc>=step && p.alive){
    race.step(step,state)
    acc-=step
  }
  if(!p.alive){finish();return}
  if(!alone && race.bots.every(b=>!b.alive)){
    alone=true
    notify('Last driver rolling. Chase your record!')
  }
  if(p.s>nextSave){persist(); nextSave=p.s+200}
  sincePass+=dt
  if(sincePass>9)combo=0
  for(const car of race.traffic){
    if(!car.passed&&car.s<p.s-4.25){
      car.passed=true
      combo++
      sincePass=0
      radio.pass()
    }
  }
  const target=Math.min(1,combo*.32)*Math.min(1,Math.max(0,(9-sincePass)*.34))
  flow+=(target-flow)*(1-Math.exp(-dt*2))
  radio.tick(dt,p,flow,true)
}
function hud(){
  const p=race.player
  text(el('distance'),distance(p.s))
  text(el('rank'),(race.bots.reduce((pos,b)=>pos+Number(b.s>p.s),1))+' / 4')
  text(spd,Math.round(p.v*3.6))
  el('flow').hidden=!combo
  if(combo)text(streak,'×'+combo)
  const hint=el('hint')
  hint.hidden=race.time>3.1
  if(!hint.hidden)text(hint,motion?'Tilt to steer  ·  Auto cruise':coarse?'Hold arrows to steer  ·  Auto cruise':'A / D to steer  ·  W for gas  ·  S to brake')
}
function animate(now){
  if(lost||document.hidden)return
  const dt=last?Math.max(.0001,Math.min(.1,(now-last)/1000)):1/60
  last=now
  world.adapt(dt,playing())
  idleTime+=dt
  if(!playing()&&idleTime<(phase==='menu'?1/30-.001:.12))return
  const step=idleTime
  idleTime=0
  if(playing())run(dt)
  const menu=phase==='menu'||phase==='settings'
  world.draw(race,menu,saved.view,playing()?dt:phase==='menu'?Math.min(.06,step):0,flow,saved.smooth)
  if(playing()){
    hud()
    world.markers(label)
  }
  elapsed+=step
  frames++
  if(elapsed>=.6){
    if(!fps.hidden)text(fps,Math.round(frames/elapsed)+' FPS')
    elapsed=frames=0
  }
}

async function start(){
  sync()
  world=await makeWorld(el('canvas'),el('dash'))
  world.setQuality(saved.quality,true)
  el('canvas').addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    lost=true
    pause()
    notify('Restoring graphics…',30000)
  })
  el('canvas').addEventListener('webglcontextrestored',()=>{
    lost=false
    last=0
    notify('Graphics restored')
  })
  world.draw(race,true,saved.view,0,0,saved.smooth)
  world.renderer.setAnimationLoop(animate)
  text(el('start').querySelector('span'),'Start race')
  el('start').disabled=false
  // Read-only counters for smoke tests and on-device diagnostics.
  window.highwayReport=()=>({...world.report(),phase,view:saved.view,motion,lost,
    metres:race.player.s,x:race.player.x,speed:race.player.v,steer:race.player.steer,flow})
  if(import.meta.env.PROD&&'serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>notify('Offline save unavailable'))
  }
}
start().catch(error=>{
  console.error(error)
  text(el('start').querySelector('span'),'Reload')
  el('start').disabled=false
  el('start').onclick=()=>location.reload()
  notify('Unable to load the scene. Check your connection and WebGL 2 support.',30000)
})
