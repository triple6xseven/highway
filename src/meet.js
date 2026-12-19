import {driverFinish} from './plate.js'
import { profiles } from './physics/profiles.js'
import { rims } from './garage.js'
import {paintOf,paintLabel,swatch} from './paint.js'
import { snapshot,shareMedia } from './capture.js'
import './meet.css'

const get=id=>document.getElementById(id)
const text=(el,s)=>{if(el.textContent!==s)el.textContent=s}
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))

export function installMeet({saved,notify,clear,signal}){
  let race=null,studio=null,pointer=null,shutter=false,selected=0,image=null,previous=-1
  const hud=get('hud')
  const meet=document.createElement('button')
  meet.id='meet'
  meet.innerHTML=`<svg viewBox="0 0 24 24"><path d="M3 16v-5l2-1 2-5h10l2 5 2 1v5H3zm2 0v3m14-3v3M5 10h14m-12 3h1m8 0h1"/></svg><span>Meet</span>`
  hud.append(meet)
  const page=document.createElement('section')
  page.id='meetDeck'
  page.hidden=true
  page.setAttribute('aria-label','Car meet')
  page.innerHTML=`
  <div id="meetTop">
    <div><small id="meetName"></small><b id="meetCar"></b><span id="meetPaint"></span></div>
    <div id="meetControls">
      <button id="meetHorn" class="round" aria-label="Sound horn"><svg viewBox="0 0 24 24"><path d="M3 9h4l8-5v16l-8-5H3zm15 0q4 3 0 6m2-10q7 7 0 14"/></svg></button>
      <button id="meetPhoto" class="round" aria-label="Take photo"><svg><use href="#i-camera"/></svg></button>
      <button id="meetExit" class="round" aria-label="Return to driving"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
    </div>
  </div>
  <div id="meetDrag"><small>Drag to orbit</small></div>
  <div id="meetBottom">
    <div id="meetSpec"></div>
    <div id="meetButtons">
      <button id="meetNext"><span>Next car</span><svg><use href="#i-next"/></svg></button>
      <button id="meetAngle">Wide</button>
      <button id="meetRoll" class="primary">Roll out</button>
    </div>
  </div>
  <div id="meetProof" hidden>
    <img alt="Car meet photo">
    <button id="meetRetake">Back</button>
    <button id="meetShare" class="primary">Save photo</button>
  </div>`
  document.body.append(page)
  const proof=get('meetProof'), preview=proof.querySelector('img')
  function discard(){
    if(image)URL.revokeObjectURL(preview.src)
    preview.removeAttribute('src')
    image=null
    proof.hidden=true
  }
  function close(){
    if(!studio)return
    discard()
    page.hidden=true
    hud.classList.remove('inspecting')
    studio=pointer=null
    shutter=false
    clear()
  }
  function nearby(){
    const list=[{car:race.player,nick:saved.nick||'You',variant:saved.variant,...driverFinish(saved)}]
    for(const entry of race.match?.drivers||[]){
      const car=entry.remote
      if(Math.abs(car.s-race.player.s)<12&&car.v<2)list.push({...entry.friend,car})
    }
    return list
  }
  function describe(list){
    if(selected>=list.length)selected=0
    const slot=list[selected],car=profiles[slot.variant]
    const wheel=rims[slot.rim]
    get('meetName').textContent=(race.player.s<22?'Midnight Meet':'Roadside Meet')+'   /   '+slot.nick
    get('meetCar').textContent=car.name
    get('meetPaint').textContent=paintLabel(slot)+'  ·  '+wheel[0]+' rims'+(slot.stripe?'  ·  Stripes':'')+(slot.plate?'  ·  '+slot.plate:'')
    page.style.setProperty('--coat',swatch(paintOf(slot)))
    get('meetSpec').textContent=car.description+'   /   '+car.drive+'   /   '+car.hp+' hp   /   '+car.mass+' kg'
    get('meetNext').hidden=list.length<2
    get('meetNext').firstElementChild.textContent='Car '+(selected+1)+' / '+list.length
    get('meetRoll').textContent=race.match?.host?'Roll out':'Drive'
    studio.car=slot.car
    const xs=list.map(e=>e.car.x),ss=list.map(e=>e.car.s)
    const min=Math.min(...xs),max=Math.max(...xs)
    studio.group=list.length>1?{s:(Math.min(...ss)+Math.max(...ss))*.5,x:(min+max)*.5,
      airY:0,width:max-min+3,depth:Math.max(...ss)-Math.min(...ss)+5}:null
    get('meetAngle').textContent=studio.wide?'Close':studio.group?'Group':'Wide'
    previous=list.length
  }
  function open(){
    if(studio||!race||meet.hidden)return
    clear()
    selected=0
    hud.classList.add('inspecting')
    studio={angle:-.56,height:2,distance:6.95,wide:false,car:race.player}
    describe(nearby())
    page.hidden=false
    page.classList.remove('touched')
    page.classList.toggle('smooth',saved.smooth)
  }
  meet.onclick=open
  get('meetExit').onclick=close
  get('meetRoll').onclick=()=>{
    if(race.match?.host)signal('roll')
    close()
  }
  get('meetNext').onclick=()=>{
    const list=nearby()
    selected=(selected+1)%list.length
    describe(list)
  }
  let lastHorn=-Infinity
  get('meetHorn').onclick=()=>{
    if(performance.now()-lastHorn<335)return
    lastHorn=performance.now()
    signal('horn')
  }
  get('meetAngle').onclick=()=>{
    studio.wide=!studio.wide
    studio.height=studio.wide?3.9:1.55
    studio.distance=studio.wide?10.6:6.95
    if(studio.group)studio.angle=studio.wide?-.08:-.56
    get('meetAngle').textContent=studio.wide?'Close':studio.group?'Group':'Wide'
  }
  const pad=get('meetDrag')
  pad.onpointerdown=e=>{
    if(pointer||e.button!==0)return
    page.classList.add('touched')
    pad.setPointerCapture(e.pointerId)
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,a:studio.angle,h:studio.height}
  }
  pad.onpointermove=e=>{
    if(!studio||pointer?.id!==e.pointerId)return
    studio.angle=pointer.a+(pointer.x-e.clientX)*5/Math.min(innerWidth,600)
    studio.height=clamp(pointer.h+(e.clientY-pointer.y)*6/innerHeight,.46,4.7)
  }
  pad.onlostpointercapture=()=>{pointer=null}
  get('meetRetake').onclick=discard
  get('meetPhoto').onclick=()=>{shutter=true}
  get('meetShare').onclick=()=>{if(image)shareMedia(image,'Highway-Meet-'+Date.now()+'.jpg')}
  function capture(){
    const current=studio
    shutter=false
    snapshot(get('canvas')).then(blob=>{
      if(!current||studio!==current)return
      discard()
      image=blob
      preview.src=URL.createObjectURL(blob)
      proof.hidden=false
      get('meetShare').textContent=navigator.share&&navigator.canShare?.({files:[new File([image],'photo.jpg',{type:image.type})]})?'Share photo':'Save photo'
    }).catch(()=>notify('Photo unavailable'))
  }
  let refresh=0,lastCue=-1
  function update(run,visible){
    if(!visible||race!==run){
      close()
      if(!meet.hidden)meet.hidden=true
      lastCue=-1
    }
    race=run
    if(!visible)return
    const p=race.player,signal=race.match?.convoy?.roll
    const remain=signal?Math.ceil(signal-race.time):0
    const call=signal&&remain>=0&&remain<=4
    if(call){
      if(!image)close()
      if(lastCue!==remain){
        notify(remain>0?'Convoy  ·  '+Math.min(3,remain):'Roll out!',remain>0?870:1200)
        lastCue=remain
      }
    }else lastCue=-1
    const hide=!!(call||p.v>.35||p.airborne||race.lookBack)
    if(meet.hidden!==hide)meet.hidden=hide
    if(meet.hidden){if(!image)close();return}
    text(meet.lastElementChild,p.s<22?'Meet':'Park')
    if(!studio)return
    if(race.time>=refresh||race.time<refresh-1){
      refresh=race.time+.18
      const list=nearby()
      if(previous!==list.length||studio.car!==list[selected]?.car||studio.wide&&studio.group)describe(list)
    }
    if(shutter)capture()
  }
  return {update,close,get studio(){return studio},back(){if(image)discard();else close()}}
}
