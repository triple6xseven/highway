import {shareGameRoot} from '../link/origins.js'
import {isDirectIOSMenu} from '../compact-menu.js'
import {oceanDepth} from '../city/atlas.js'
import {depthAt,magicAt} from '../districts.js'
import {recordCarTitle} from '../city/record-identity.js'
import {leaderReplay} from './leader.js'
import {ReplayTape} from './tape.js'
import {cameraNames,shots} from './cameras.js'
import {clipRecorder} from './export.js'
import {linkToRide} from './route.js'
import {snapshot,saveMedia,shareMedia} from '../capture.js'
import './ui.css'

const get=id=>document.getElementById(id)
const stamp=t=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0')
const speeds=[1,.5,.25]
const mark='<svg viewBox="0 0 24 24"><path d="M4 10a8.6 8.6 0 1 1 1.4 7.3M4 4v6h6"/><path d="m10 9 5 3-5 3z" fill="currentColor"/></svg>'
const icon=id=>`<svg><use href="#i-${id}"/></svg>`
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const formats=[0,9/16,16/9]

export function instantReplay(saved,renderer,invalidate,radio){
  // The actual displayed finish (including split paint overrides) arrives
  // from the same commit as world.customize, not the current garage save.
  let localFinish=null
  function setFinish(variant,coat,stripe,rimColor,plate,kit,ink,nitroLook){
    // Editor draft canvases are transient and never borrowed by a film.
    localFinish={variant,coat,stripe,rimColor,plate,kit,ink:typeof ink==='string'?ink:undefined,nitroLook}
  }
  const own=new ReplayTape(()=>localFinish)
  let tape=own,leaveLeader=null
  const canvas=get('canvas'),dash=get('dash')
  const panel=document.createElement('dialog')
  panel.id='cinema'
  panel.setAttribute('aria-label','Instant replay')
  panel.innerHTML=`
    <button id="filmStage" aria-label="Show or hide replay controls"></button>
    <div id="filmHeader">
      <button id="filmExit" class="round" aria-label="Back to drive menu">${icon('close')}</button>
      <span class="filmLabel"><small>Highway</small>Replay</span>
      <span id="filmLeader" hidden><small></small><b></b></span>
      <span id="leaderSpeed" hidden></span>
      <button id="filmMark" hidden></button>
      <button id="filmClean" aria-label="Hide controls"><svg viewBox="0 0 24 24"><path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/></svg></button>
      <button id="filmExport" aria-expanded="false">Export <svg viewBox="0 0 24 24"><path d="M12 14V3m-4 4 4-4 4 4M5 11H3v9h18v-9h-2"/></svg></button>
    </div>
    <div id="filmTools">
      <div id="filmScrub"><input id="filmTime" type="range" min="0" max="30" step=".01" value="0" aria-label="Playback position"><div id="filmPins"></div></div>
      <div id="filmBar">
        <button id="filmPlay" autofocus aria-label="Pause replay"></button><b id="filmStamp"></b>
        <button id="filmSpeed" aria-label="Playback speed">1×</button>
        <label id="filmShot">${icon('camera')}<select id="filmCamera" aria-label="Replay camera">
          ${shots.map(name=>`<option value="${name}">${cameraNames[name]}</option>`).join('')}
        </select></label>
      </div>
    </div>
    <div id="filmPanel" hidden>
      <div class="filmRow"><b>Frame</b><button id="filmPanelExit" aria-label="Close export">${icon('close')}</button></div>
      <div class="filmRow" id="filmFrame"><button>Screen</button><button>9:16</button><button>16:9</button></div>
      <div class="filmRow"><button id="filmLogo" aria-pressed="false">Watermark</button><button id="filmLink">Copy route</button></div>
      <div class="filmRow"><button id="filmPhoto">Photo</button><button id="filmVideo">Record</button></div>
      <p id="filmStatus" role="status"></p>
      <div id="filmSave" class="filmRow" hidden><button id="filmShare">Share</button><button id="filmDownload" class="primary">Save</button></div>
    </div>
    <button id="filmStop" hidden><i></i><span>Stop recording</span></button>`
  document.body.append(panel)
  const slider=get('filmTime'),play=get('filmPlay'),shot=get('filmCamera'),rate=get('filmSpeed')
  const menu=get('filmPanel'),markButton=get('filmMark'),clean=get('filmClean')
  const exportButton=get('filmExport'),stopButton=get('filmStop'),status=get('filmStatus')
  const directIOS=isDirectIOSMenu(),buttons=[]
  // In the direct iOS app the local film belongs on Home, away from
  // both Close and Exit/Resume. Browser/result shortcuts stay unchanged.
  for(const key of directIOS?['menu']:['options','results','passResult','lessonResult']){
    const b=document.createElement('button')
    b.hidden=true
    b.type='button'
    b.className='watchFilm'
    b.id='watch'+key
    b.innerHTML=mark+(key==='menu'?'<span>Last replay</span>':'Replay')
    b.onclick=()=>{if(!b.hidden&&!b.disabled)open(key!=='menu')}
    const host=get(key)
    if(key==='menu'){b.setAttribute('aria-label','Open last ride replay');get('grid').append(b)}
    else if(key==='options')get('close').before(b)
    else host.querySelector('footer').before(b)
    buttons.push(b)
  }
  let time=0,speed=1,running=false,dirty=false,cut=false,marks=[],next=0
  let frame=0,stampOn=false,asset=null,filename='',serial=0
  const capture=clipRecorder(canvas,dash,receive,unsupported,radio)
  get('filmVideo').hidden=!capture.ready
  function unsupported(){
    stopButton.hidden=true
    showExport(true)
    get('filmVideo').hidden=true
    playback(false)
    status.textContent='Video unavailable. Save a photo or hide controls and use screen recording.'
  }
  function receive(blob,ext='jpg'){
    if(!panel.open)return
    playback(false)
    stopButton.hidden=true
    asset=blob
    filename='highway-'+Date.now()+'.'+ext
    get('filmSave').hidden=false
    get('filmShare').hidden=!navigator.share||!navigator.canShare?.({files:[new File([asset],filename,{type:blob.type})]})
    showExport(true)
    status.textContent=ext.toUpperCase()+' ready · '+(blob.size/1048576).toFixed(2)+' MB'
  }
  const exportCurrent=id=>id===serial&&panel.open&&!menu.hidden
  function showExport(visible){
    if(!visible)serial++
    menu.hidden=!visible
    exportButton.setAttribute('aria-expanded',String(visible))
    if(visible){
      panel.classList.remove('clean')
      if(!asset)status.textContent=capture.ready&&!get('filmVideo').hidden?
        'Record from here · Up to 30 s. Sound follows your mix where supported.':'Save a photo or hide controls and use screen recording.'
    }
  }
  function playback(on){
    running=on
    if(!on)radio.tick(0,tape.scene?.player??{},0,false)
    play.innerHTML=on?icon('pause'):time>=tape.duration?mark:'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4v16l13-8Z"/></svg>'
    play.setAttribute('aria-label',on?'Pause replay':'Play replay')
  }
  function updateTime(){
    slider.value=String(time)
    const pc=100*time/Math.max(.05,tape.duration)
    slider.style.setProperty('--pos',pc+'%')
    text(get('filmStamp'),stamp(time)+' / '+stamp(tape.duration))
  }
  function seek(t){
    time=Math.max(0,Math.min(tape.duration,t))
    dirty=cut=true
    updateTime()
  }
  function frameFormat(i){
    serial++
    frame=i
    for(const [j,b] of [...get('filmFrame').children].entries())b.setAttribute('aria-pressed',String(i===j))
    renderer().format(formats[i])
    dirty=cut=true
  }
  function changeCamera(name){
    shot.value=name
    dirty=cut=true
  }
  function changeSpeed(){
    speed=speeds[(speeds.indexOf(speed)+1)%speeds.length]
    rate.textContent=speed+'×'
  }
  function pick(i){
    const hit=marks[i]
    if(!hit)return
    markButton.textContent=hit.title+' ›'
    markButton.setAttribute('aria-label','Next highlight. Current highlight '+hit.title)
    next=(i+1)%marks.length
    seek(hit.at-2.36)
    playback(true)
    showExport(false)
  }
  function watch(trace,leave){
    if(panel.open)return
    tape=leaderReplay(trace)
    leaveLeader=leave
    const title=get('filmLeader')
    get('leaderSpeed').hidden=title.hidden=false
    const leg=trace.mountain?(trace.direction===1?'DOWNHILL':'UPHILL'):'GLOBAL'
    const badge=trace.reference?'PRACTICE':trace.personal?'LOCAL PB':'#1'
    title.firstChild.textContent=badge+' · '+leg+(trace.key==='drift'?' · DRIFT':'')
    title.lastChild.textContent=trace.leader.name+' · '+recordCarTitle(trace.leader.car)
    panel.classList.add('worldRun')
    open()
  }
  function open(autoplay=true){
    if(panel.open||tape.duration<.4)return
    serial++
    document.body.classList.add('reviewing')
    radio.unlock()
    panel.classList.remove('clean')
    panel.showModal()
    frameFormat(0)
    speed=1
    rate.textContent='1×'
    slider.max=String(tape.duration)
    marks=tape.marks()
    const rail=get('filmPins')
    rail.replaceChildren()
    markButton.hidden=!marks.length
    let best=-1
    for(let i=0;i<marks.length;i++){
      const m=marks[i]
      const pin=document.createElement('i')
      pin.style.left=100*m.at/tape.duration+'%'
      rail.append(pin)
      if(best<0||m.weight>=marks[best].weight)best=i
    }
    if(tape!==own)seek(0)
    else if(best>=0)pick(best)
    else seek(Math.max(0,tape.duration-12))
    changeCamera(tape!==own||saved.smooth?'chase':'orbit')
    showExport(false)
    playback(autoplay)
    draw(0)
  }
  function close(){
    if(!panel.open)return
    serial++
    capture.stop(true)
    playback(false)
    asset=null
    get('filmSave').hidden=true
    stopButton.hidden=true
    frameFormat(0)
    document.body.classList.remove('reviewing')
    panel.close()
    if(tape!==own){
      tape=own
      get('leaderSpeed').hidden=get('filmLeader').hidden=true
      panel.classList.remove('worldRun')
      const back=leaveLeader
      leaveLeader=null
      back?.()
    }
    invalidate()
  }
  function show(phase,race){
    if(panel.open)close()
    const valid=own.owner===race&&own.duration>=.4
    if(valid&&(phase==='results'||phase==='passResult')&&race.player.alive)own.note(7)
    if(directIOS){
      // A local film is already a bounded render-only snapshot. Keep the
      // last accepted clip during menu navigation, but release all live
      // ride/peer references. Starting another ride invalidates it even
      // when the new ride has not recorded its first physics sample.
      if(phase==='drive'&&own.owner!==race)own.clear()
      else if(own.owner&&own.owner!==race){
        if(own.duration>=.4)own.park()
        else own.clear()
      }
      for(const b of buttons)b.hidden=phase!=='menu'||!!own.owner||own.duration<.4
    }else{
      for(const b of buttons)b.hidden=!valid||!['pause','results','passResult','lessonResult'].includes(phase)
      if(own.owner&&own.owner!==race)own.clear()
    }
  }
  function draw(dt,force=false){
    if(!panel.open||(!running&&!dirty&&!force))return
    if(running)time=Math.min(tape.duration,time+dt*speed)
    const scene=tape.read(time,cut)
    if(tape!==own)text(get('leaderSpeed'),Math.round(scene.player.v*3.6)+' km/h')
    scene.shot=shot.value
    scene.lookBack=shot.value==='rear'
    const view=shot.value==='driver'?'driver':shot.value==='cockpit'?'cockpit':'chase'
    renderer().draw(scene,false,view,cut?0:dt*speed,scene.flow,saved.smooth,scene.abyss,false,false,saved.dashboard)
    if(running){
      const p=scene.player
      const water=p.ridge?0:scene.city?oceanDepth(p.x,p.z):scene.course?0:depthAt(p.s,scene.abyss)
      const deep=p.ridge?0:scene.city?(scene.district===8?1:water):scene.course?0:magicAt(p.s,scene.abyss)
      radio.tick(dt,p,scene.flow,true,water,deep,scene.weather?.rain,scene.weather)
      if(scene.streets?.audio)radio.debris(scene.streets.audio)
    }
    capture.frame()
    if(time>=tape.duration&&running){
      playback(false)
      if(capture.recording)capture.stop()
    }
    dirty=cut=false
    updateTime()
  }
  function toggle(){
    if(!running&&time>=tape.duration)seek(0)
    playback(!running)
  }
  play.onclick=toggle
  slider.oninput=()=>{playback(false);seek(+slider.value)}
  markButton.onclick=()=>pick(next)
  shot.onchange=()=>changeCamera(shot.value)
  rate.onclick=changeSpeed
  get('filmStage').onclick=()=>{
    if(capture.recording)return
    if(!menu.hidden){showExport(false);return}
    panel.classList.toggle('clean')
  }
  clean.onclick=()=>{showExport(false);panel.classList.add('clean')}
  get('filmExit').onclick=close
  get('filmPanelExit').onclick=()=>showExport(false)
  panel.oncancel=e=>{e.preventDefault();close()}
  exportButton.onclick=()=>{playback(false);showExport(menu.hidden)}
  for(const [i,b] of [...get('filmFrame').children].entries())b.onclick=()=>frameFormat(i)
  get('filmLogo').onclick=e=>{
    stampOn=!stampOn
    e.currentTarget.setAttribute('aria-pressed',String(stampOn))
  }
  get('filmPhoto').onclick=async()=>{
    playback(false)
    draw(0,true)
    const id=++serial
    try{
      const blob=await snapshot(canvas,dash,0,stampOn)
      if(exportCurrent(id))receive(blob)
    }catch{if(exportCurrent(id))status.textContent='Could not save this view. Try screen recording.'}
  }
  get('filmVideo').onclick=()=>{
    if(time>=tape.duration-.36)seek(0)
    get('filmSave').hidden=true
    asset=null
    draw(0,true)
    radio.unlock()
    if(capture.recording)return
    stopButton.hidden=false
    showExport(false)
    panel.classList.add('clean')
    stopButton.lastElementChild.textContent='Preparing · Cancel'
    capture.begin(stampOn,()=>{
      stopButton.lastElementChild.textContent='Stop recording'
      draw(0,true)
      playback(true)
    })
  }
  stopButton.onclick=()=>{
    playback(false)
    capture.stop()
    stopButton.hidden=true
    showExport(true)
    status.textContent=capture.recording?'Finishing clip…':'Recording cancelled.'
  }
  get('filmDownload').onclick=()=>{if(asset)saveMedia(asset,filename)}
  get('filmShare').onclick=async()=>{
    if(!asset)return
    const id=++serial
    try{await shareMedia(asset,filename)}catch{if(exportCurrent(id))status.textContent='Use Save to keep the file.'}
  }
  get('filmLink').onclick=async()=>{
    const url=linkToRide(tape.scene,shareGameRoot(location,globalThis.Capacitor)),id=++serial
    try{
      await navigator.clipboard.writeText(url)
      if(exportCurrent(id))status.textContent='Route link copied. Your friend will see the highlighted ride.'
    }catch{if(exportCurrent(id))status.textContent=url}
  }
  window.addEventListener('keydown',e=>{
    if(!panel.open||e.altKey||e.ctrlKey||e.metaKey)return
    e.stopImmediatePropagation()
    if(e.code==='Escape'){
      e.preventDefault()
      if(!menu.hidden)showExport(false)
      else close()
      return
    }
    if(capture.recording)return
    if((e.target===shot||e.target===slider)&&e.code.startsWith('Arrow'))return
    if(e.code==='Space'){
      // Keep native activation for focused replay buttons and form controls.
      // The play button starts with focus; elsewhere Space is a shortcut.
      if(e.target.closest?.('button,input,select,textarea,[contenteditable]'))return
      e.preventDefault()
      if(!e.repeat)toggle()
    }
    if(e.code==='KeyC')changeCamera(shots[(shots.indexOf(shot.value)+1)%shots.length])
    if(e.code==='KeyH')panel.classList.toggle('clean')
    if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(time+(e.code==='ArrowLeft'?-1:1))}
  },true)
  return {
    tape:own,setFinish,watch,show,draw,close,get active(){return panel.open},
    report:()=>({...own.report(),leader:tape.trace?.leader.name,active:panel.open,playing:running,position:time,speed,camera:shot.value,
      format:formats[frame],recording:capture.recording,video:capture.ready&&!get('filmVideo').hidden})
  }
}
