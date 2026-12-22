import {familyOf} from './collection.js'
import {getSetup} from './physics/profiles.js'
import {torqueFraction} from './physics/drivetrain.js'
import {voiceFor} from './powertrain-sound.js'

// Neutral revs have their own crank inertia. Never modify a live or saved
// vehicle, its gearbox, or the race clock while auditioning the engine.
export function installRev(saved,radio){
  const button=document.getElementById('revEngine')
  const label=button.querySelector('b'),detail=button.querySelector('small')
  const car={variant:-1,rpm:0,boost:0,v:0,gear:0,brake:0,roll:0,pitch:0,s:0,nitro:0}
  let active=false,held=false,pointer=null,blip=0,tail=0,release=0,uiTime=0,demo=0
  const demoDuration=1.05
  let revKey='Square'
  let spec,tuningRef
  const audioAvailable=!!(window.AudioContext||window.webkitAudioContext)
  function readout(){
    const muted=saved.muted||!saved.effects||saved.levels.engine===0
    const ratio=active?car.rpm/spec.redline:0
    const rpm=Math.round(car.rpm/10)*10
    const main=active?rpm+' RPM':'Rev engine'
    const status=!audioAvailable?'No audio':muted?'Engine muted':voiceFor(car.variant)
    if(label.textContent!==main)label.textContent=main
    const hint=document.documentElement.classList.contains('gamepad')?revKey+' · '+status:status
    if(detail.textContent!==hint)detail.textContent=hint
    button.classList.toggle('limit',ratio>.91)
    const value=ratio.toFixed(3)
    if(button.style.getPropertyValue('--rev')!==value)button.style.setProperty('--rev',value)
  }
  function stop(){
    if(!active)return
    active=held=false
    pointer=null
    car.nitroDemo=false
    car.nitro=car.pitch=car.roll=car.boost=blip=tail=release=demo=0
    button.classList.remove('running')
    radio.preview(null)
    readout()
  }
  function refresh(){
    const tune=saved.tuning?.[saved.variant]
    if(car.variant!==saved.variant){
      stop()
      car.variant=saved.variant
      spec=getSetup(car.variant,tune)
      tuningRef=tune
      car.rpm=spec.idle
    }else if(tune!==tuningRef){
      // Tuning edits never rebuild the car or restart the neutral audition.
      // Re-read the validated mechanical setup just once on a committed edit.
      spec=getSetup(car.variant,tune)
      tuningRef=tune
      car.rpm=Math.max(spec.idle,Math.min(spec.redline,car.rpm))
    }
    readout()
  }
  function start(){
    if(demo)stop()
    if(!active){
      refresh()
      radio.unlock()
      active=true
      button.classList.add('running')
      car.rpm=spec.idle
    }
    held=true
    blip=.19
    tail=.38
    uiTime=0
    radio.preview(car)
  }
  function playNitro(){
    stop()
    start()
    held=false
    car.nitroDemo=true
    demo=demoDuration
  }
  function stopNitro(){if(demo)stop()}
  const up=e=>{
    if(e.pointerId!==pointer)return
    pointer=null
    held=false
  }
  button.addEventListener('pointerdown',e=>{
    if(pointer!==null||e.button!==0)return
    e.preventDefault()
    stopNitro()
    pointer=e.pointerId
    button.setPointerCapture(pointer)
    start()
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,up)
  button.addEventListener('click',e=>{
    if(!e.detail&&!held&&!e.pointerType){start();held=false}
  })
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyW'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||!button.offsetWidth||e.target.matches?.('input,select,textarea'))return
    e.preventDefault()
    start()
  })
  window.addEventListener('keyup',e=>{if(e.code==='KeyW')held=false})
  window.addEventListener('blur',stop)
  function tick(dt){
    if(!active)return
    const {idle,redline,curve,torque}=spec
    blip=Math.max(0,blip-dt)
    const gas=held||blip>0||demo>.17
    const load=gas?1:0
    const was=car.boost
    car.boost+=(load-was)*(1-Math.exp(-dt*30))
    const speed=(car.rpm-idle)/(redline-idle)
    const drive=torque*torqueFraction(curve,car.rpm)
    const inertia=[.43,.37,.61,.58,.29,.64,.34][familyOf(car.variant)]
    const drag=(.1+.65*speed)*spec.engineBrake
    const impulse=(drive*car.boost-drag)/inertia*30/Math.PI
    car.rpm=Math.max(idle,Math.min(redline,car.rpm+dt*impulse))
    if(!gas)car.rpm=idle+(car.rpm-idle)*Math.exp(-dt*2.35)
    car.roll+=(.022*(car.boost-speed)-car.roll)*(1-Math.exp(-dt*14))
    car.pitch=car.roll*.45
    if(demo){
      demo=Math.max(0,demo-dt)
      if(!demo){stop();return}
      car.nitro=.86*Math.min(1,(demoDuration-demo)/.12,demo/.21)
    }else{
      if(!gas&&was>.33&&speed>.32&&!release)release=.205
      release=Math.max(0,release-dt)
      car.nitro=release>.10?.35:release>.025&&release<.074?.18:0
    }
    if(car.rpm<=idle+12&&!gas)tail-=dt
    if(tail<=0){stop();return}
    radio.preview(car)
    uiTime-=dt
    if(uiTime<=0){readout();uiTime=.04}
  }
  let padHeld=false
  function gamepad(down,key){
    if(key!==revKey){revKey=key;readout()}
    if(down===padHeld)return
    padHeld=down
    if(down)start()
    else if(pointer===null)held=false
  }
  return {tick,refresh,stop,stopNitro,playNitro,preview:()=>active?car:null,gamepad}
}
