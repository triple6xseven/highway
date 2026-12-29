import {basslineDescentIndex} from './city/bassline-gate.js'
import {basslineRide,passRadioOwner} from './pass-audio-route.js'
import {cathedralDescentIndex} from './city/cathedral-gate.js'
import {startRecovery,stepRecovery} from './recovery-pulse.js'
import {cityParkMatchesLayout,mountainRoute} from './mountain-contract.js'
import {cityParkingPose,createCityParkingSave} from './city/parking-save.js'
import {driftGauge} from './drift-gauge.js'
import {installBuildStatus} from './build-status.js'
import {graphicsRecovery} from './graphics-recovery.js'
import {pageGraphics} from './page-graphics.js'
import {createRidePreparation} from './ride-preparation.js'
import {createHandoffOwner} from './handoff-owner.js'
import {highwaySnapshot} from './highway-snapshot.js'
import {resetRoadCar,resetPassCar} from './ride-contact.js'
import {freeRoadRecovery,recoverFreeRoad} from './free-road-recovery.js'
import {showRecoveryWings,clearRecoveryWings} from './recovery-wings.js'
import {installKeyboard} from './keyboard.js'
import {installSplitControls} from './split-input.js'
import {paintOf} from './paint.js'
import {nitroLook} from './nitro-looks.js'
import {driverFinish,pairFinish} from './plate.js'
import {wheelGuide} from './analog.js'
import {transportStats} from './party.js'
import {drivingView,rideCameras,inCabin} from './cabin.js'
import {DriveRewind,allowsRewind} from './drive-rewind.js'
import { installPhoneFeedback } from './phone-feedback.js'
import { installGamepad,drivingPad } from './gamepad.js'
import { draft } from './convoy.js'
import {freePause,idleDrive,mayDropDriveTime} from './online-pause.js'
import {SoloPhonePressure} from './solo-phone-pressure.js'
import {mobileRideDelta,recoveryGap} from './mobile-frame-recovery.js'
import { installMeet } from './meet.js'
import { startPass,activatePass,passCommand,stepPass,formatTime } from './touge-run.js'
import {skies as mountainSkies} from './touge-sky.js'
import {mountainCard} from './mountain-cards.js'
import { passes,selectPass,passIndex,tougeLength,isLocalPass } from './touge-track.js'
import {acceptFront} from './city/climate.js'
import {passEnabled,onPass,retryDirection} from './pass-run.js'
import {passRestartInput} from './pass-restart-input.js'
import {passBoards} from './pass-boards.js'
import { installTouge } from './touge-ui.js'
import { activateLesson, judgeLesson, startLesson } from './academy.js'
import { installAcademy } from './academy-ui.js'
import { placeGuest } from './open-ride.js'
import { installHangar } from './city/hangar.js'
import {localPocket,pocketEntry,savedVista} from './city/pockets.js'
import {installFirstDriveCoach} from './city/first-drive.js'
import './city/first-drive.css'
import { rideNames,bike,plane } from './city/test-rides.js'
import { City } from './city/drive.js'
import {ridgeOf,crest} from './city/climbs.js'
import {drivingUp,roadLabel} from './city/ridge-road.js'
import { zones,eventById,oceanDepth,districtName } from './city/atlas.js'
import { installCityMap } from './city/map.js'
import './city/city.css'
import { loadDriveProfile,selectHandling,handlingFor } from './drive-profile.js'
import { chooseDrive, recordStore } from './physics/session.js'
import {soloNitroBoost} from './physics/nitro.js'
import {isSoloNitroPractice} from './nitro-practice.js'
import {cityDescentBlock,cityStandaloneDescent} from './city/descent-entry.js'
import {bindRideTap} from './ride-tap.js'
import { TickClock,stepSeconds,presetName,scoreRulesetFor,hasDrive3Rules,hasDriverSport } from './physics/version.js'
import { LocalFlightPose } from './local-flight-pose.js'
import { driftFeedback } from './physics/drift-score.js'
import { installRideLog } from './ride-log.js'
import {telemetryVersion} from '../diagnostics/format.js'
import { installLayout } from './touch-layout.js'
import {hudLayoutLayer,hudItemVisible} from './hud-layout-registry.js'
import {installHudLayoutMenu} from './hud-layout-menu.js'
import {installAnalog} from './analog.js'
import {checkpointKey as runKey,loadPreferences,rememberPreferenceDefaults,writePreferences} from './preferences.js'
import {detectDevice,displayProfile,installGraphics,normalizeGraphics,Pacer,renderPlan,ridePacingGuard} from './graphics.js'
import {fpsMeter,savedMeterMode} from './fps-meter.js'
import {driveReadouts} from './drive-readouts.js'
import {FrameStats} from './frame-stats.js'
import './graphics.css'
import './analog.css'
import { makeWorld } from './world.js'
import { Race } from './race.js'
import { Drift } from './drift.js'
import { courseLength } from './drift-track.js'
import { online } from './online.js'
import { metric,number,driveOptions,driveLabel,freeHandling } from './duel.js'
import { installHearts } from './hearts.js'
import { Radio } from './audio.js'
import {installRev} from './rev.js'
import { garage,models } from './garage.js'
import { routeAtmosphere,worldAt,worldName,nextWorld } from './districts.js'
import {instantReplay} from './replay/ui.js'
import {markRide} from './replay/route.js'
import {setWeather,weatherName,skies} from './conditions.js'
import { RimInput } from './rim-input.js'
import { createInput } from './input.js'
import {installLookPanel} from './look-panel.js'

import { Arcade } from './arcade.js'
import { assist } from './assist.js'
import {burnoutRide,manualDonutRide} from './burnout-control.js'
import { gasLock } from './gas-lock.js'
import { installViewport } from './viewport.js'
import { installRoster } from './roster.js'
import { checkpoint,restoreCheckpoint } from './checkpoint.js'
import { installFriends } from './friends.js'
import { installLobby } from './lobby-profile.js'
import { createGhost } from './ghost.js'
import './ghost.css'
import { installPresence } from './presence.js'
import './arcade.css'
import './presence.css'
import './ride.css'
import './tuning.css'
import './body-looks.css'
import './garage-nitro.css'
import './vinyl-lab.css'
import './controls.css'
import './interface-size.css'
import {installInterfaceSize} from './interface-size.js'
import {desktop} from './desktop.js'
import {navigation} from './navigation.js'
import {installDeveloperMenu} from './dev-menu.js'
import {installRemoteLab} from './remote-lab.js'
import {titleTapeEnabled} from './title-tape.js'
import {installAdvancedCamera} from './camera-advanced.js'
import {normalizeCameraOrder,nextCamera,cameraLabel,isAdvancedCamera} from './camera-presets.js'
import './dev-menu.css'

installViewport()
const el=id=>document.getElementById(id)
const text=(node,value)=>{if(node.textContent!==String(value))node.textContent=value}
const click=(id,fn)=>el(id).addEventListener('click',fn)
const distance=s=>Math.floor(s).toLocaleString('en-US')+' m'
const coarse=matchMedia('(pointer:coarse)').matches
const preferencesStorage=()=>localStorage
const saved=loadPreferences(preferencesStorage,{
  touchOnly:coarse&&!matchMedia('(any-pointer:fine)').matches,
  reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches
})
saved.menuVhs=saved.menuVhs===true
saved.cameraOrder=normalizeCameraOrder(saved.cameraOrder)
saved.advancedCamera=isAdvancedCamera(saved.advancedCamera)?saved.advancedCamera:'off'
if(saved.advancedCamera!=='off')saved.view='chase'
const activeCamera=()=>isAdvancedCamera(saved.advancedCamera)?saved.advancedCamera:drivingView(saved.view)
let cameraEditor=null
installInterfaceSize(saved,save,el('interfaceScale'),document.documentElement)
if(!['classic','afterglow'].includes(saved.track))saved.track='classic'
loadDriveProfile(saved)
const device=detectDevice(navigator),pacer=new Pacer(),stats=new FrameStats()
if(!['auto','eco','high','ultra'].includes(saved.quality))saved.quality='auto'
saved.graphics=normalizeGraphics(saved.graphics)
if(!skies.includes(saved.weather))saved.weather='cycle'
saved.rainFX=saved.rainFX!==false
if(!['near','auto','far'].includes(saved.drawDistance))saved.drawDistance='auto'
saved.controlSize=Number.isFinite(saved.controlSize)?Math.max(90,Math.min(400,saved.controlSize)):120
let saveWarning=false
function save(){return saveWithSetupGuard()}
function saveWithSetupGuard(setupAction){
  const durable=writePreferences(preferencesStorage,saved,setupAction)
  if(durable){
    saveWarning=false
  }else if(!saveWarning){
    notify('Changes are temporary. Check device storage.',4000)
    saveWarning=true
  }
  return durable
}
let noticeTimer
function notify(message,ms=2450){
  text(el('notice'),message)
  el('notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{el('notice').hidden=true},ms)
}

let world, phase='menu', race=new Race(), motion=false, lost=false, settleResults=null, remoteLab=null
const phonePressure=new SoloPhonePressure()
const graphicsStartup=new AbortController()
function startRenderLoop(world){
  world.renderer.setAnimationLoop(animate)
}
const graphicsPage=pageGraphics(startRenderLoop,{shrink:device.ios,woke(restored){
  last=0
  if(restored)dirtyFrame=true
}})
const localLaunch=createHandoffOwner()
const localRidePreparation=createRidePreparation(undefined,undefined,localLaunch)
const buildStatus=installBuildStatus(el('menu'))
buildStatus.show(true)
const clock=new TickClock(),localFlightPose=new LocalFlightPose()
const flightHud=el('relicCount')
const flightLabel=document.createTextNode(''),flightSuffix=document.createTextNode('')
const flightHeight=document.createElement('span')
flightHeight.className='flightHeight'
function showFlightHud(ride,p){
  if(flightHeight.parentNode!==flightHud)flightHud.replaceChildren(flightLabel,flightHeight,flightSuffix)
  text(flightLabel,rideNames[ride]+' · ')
  text(flightHeight,Math.round(p.airY))
  text(flightSuffix,' m'+(ride===plane&&p.stunts?' · ↻ '+p.stunts:''))
}
let flow=0, combo=0, sincePass=100, last=0, idleTime=0
let recordAtStart=0, nextSave=0, alone=false
import {installStreams} from './streams.js'
const radio=new Radio()
const streams=installStreams({saved,radio,save,sync,notify})
const syncPassRadio=passRadioOwner(streams)
const channelLabels={music:'Music',engine:'Engine',tyres:'Tyres',wind:'Wind & water',boost:'Nitro',impacts:'Hits & landings',signals:'Chimes',horn:'Horn'}
const maxLevel=id=>id==='music'?200:100
saved.levels=Object.fromEntries(Object.keys(channelLabels).map(id=>{
  const n=saved.levels?.[id]
  return [id,Number.isFinite(n)?Math.min(maxLevel(id),Math.max(0,Math.round(n))):100]
}))
saved.muted=saved.muted===true
const musicSliders=[]
function addVolumeSlider(id,title,parent,sliderId){
  const row=document.createElement('label')
  row.innerHTML=`<span>${title}</span><input type="range" min="0" max="${maxLevel(id)}" step="1" id="${sliderId}" aria-label="${title} volume"><output></output>`
  const slider=row.querySelector('input'),readout=row.lastElementChild
  if(id==='music')musicSliders.push({slider,readout})
  slider.value=saved.levels[id]
  text(readout,slider.value+'%')
  slider.oninput=()=>{
    saved.levels[id]=slider.valueAsNumber
    text(readout,slider.value+'%')
    radio.setMix(saved.levels)
    if(id==='music'){
      for(const other of musicSliders){
        other.slider.value=slider.value
        text(other.readout,slider.value+'%')
      }
      streams.volume()
    }
    save()
  }
  parent.append(row)
}
for(const [id,title] of Object.entries(channelLabels)){
  addVolumeSlider(id,title,el(id==='music'?'musicVolume':'mixBoard'),'vol-'+id)
}
addVolumeSlider('music','Music',el('rideMusicVolume'),'ride-vol-music')
radio.setMix(saved.levels)
const playing=()=>phase==='drive'
let trafficSound=0,greenCount=0,trafficRace=null
const audioGate=document.createElement('button')
audioGate.id='audioGate'
audioGate.type='button'
audioGate.textContent='Tap to enable sound'
audioGate.hidden=true
document.body.append(audioGate)
audioGate.onclick=()=>radio.unlock()
let audioCheck=0
const wheel=new RimInput()
if(!['left','right','center'].includes(saved.wheelSide))saved.wheelSide='center'
if(!['thumb','touch','wheel'].includes(saved.control))saved.control='touch'
// A request is saved immediately. Keep using the last rendered view for the
// road, controls and replay until the first Driver cabin is ready to draw.
let lastOutsideDriver='chase'
const driverPending=()=>saved.view==='driver'&&!world?.driverReady(race.setup?.redline)
const visibleView=()=>driverPending()?lastOutsideDriver:saved.view
let gamepadActive=false
const choice=()=>{
  if(gamepadActive)return 'gamepad'
  if(motion||saved.useMotion)return 'motion'
  if(coarse&&saved.control==='thumb'&&!saved.keepThumb&&inCabin(visibleView()))return 'wheel'
  return saved.control
}
const control=()=>choice()==='wheel'&&(!inCabin(visibleView())||race.lookBack||race.player?.prototype)?'thumb':choice()
const drift=()=>race instanceof Drift
const arcade=()=>race instanceof Arcade
let assisted=false,nextCheckpoint=0,dirtyFrame=true
const roster=installRoster(el('hud'),saved,save)
const keys=installKeyboard(saved,save)
const splitKeys=coarse&&!matchMedia('(any-pointer:fine)').matches?null:installSplitControls(saved,save)
let split=null,pair=null
const burnoutButton=el('burnout')
const burnoutAvailable=()=>burnoutRide(race)&&!pair?.active&&!countdown&&!rewind.active&&!replay.active&&!meet.studio
const burnoutInputAllowed=()=>playing()&&burnoutAvailable()&&!touchLayout.editing&&!lost&&!document.hidden&&!hangar.visible&&!cityMap.visible&&!standings.visible&&!lobbyProfile.visible
const input=createInput(()=>playing()&&!cityMap.visible&&!standings.visible&&!lobbyProfile.visible,notify,on=>{motion=saved.useMotion=on;save();sync()},()=>race.player,control,()=>drift()||!!race.city,arcade,()=>race.handling||'classic',saved,wheel,keys,
  burnoutInputAllowed,()=>burnoutInputAllowed()&&manualDonutRide(race,arcade()),
  ()=>[race,race.match,race.openLAN,race.warps??0,race.match?.host,race.match?.seat,race.openLAN?.host,race.openLAN?.seat])
const restartInput=passRestartInput(input)
installLookPanel(saved,save)
installAnalog(saved,save)
const firstDriveCoach=installFirstDriveCoach(el('firstCityCoach'),saved,save,()=>selectControl('touch'))
function showFirstDriveCoach(){
  if(saved.mobileCityCoach!=='pending')return
  firstDriveCoach(race,{control:control(),active:coarse&&playing()&&!cityMap.visible&&!standings.visible&&
    !document.documentElement.classList.contains('desktop')&&!isSoloNitroPractice(race)})
}
const touchLayout=installLayout(saved,save,{getLayer:()=>phase==='pause'||playing()?hudLayoutLayer({
  city:!!race.city,course:!!race.course,ridge:!!race.player?.ridge,
  lesson:!!race.lesson,cityLight:!!(race.arena?.active||race.arena?.offered)
}):'highway'})
installHudLayoutMenu(touchLayout)
const wheelMeter=el('wheelMeter')
function wheelReadout(){
  const show=wheel.enabled&&wheel.id!==null&&(visibleView()==='driver'||saved.dashboard==='3d')
  if(wheelMeter.hidden===show)wheelMeter.hidden=!show
  if(!show)return
  const {x,y,ry}=wheel.grab
  const label=wheel.sliding?'E-BRAKE':wheel.boosting?'NITRO':wheel.feedback<-.02?'BRAKE':wheel.feedback>.02?'GAS':'COAST'
  const step=Math.round(Math.abs(wheel.feedback)*20)
  if(wheelMeter.dataset.load===label+step&&wheelMeter.dataset.pointer===String(wheel.id))return
  wheelMeter.dataset.load=label+step
  wheelMeter.dataset.pointer=wheel.id
  wheelMeter.classList.toggle('slowing',wheel.sliding||wheel.feedback<-.02)
  wheelMeter.style.left=Math.max(68,Math.min(innerWidth-68,x))+'px'
  wheelMeter.style.top=Math.max(80,y-ry-30)+'px'
  wheelMeter.style.setProperty('--load',String(step/20))
  text(wheelMeter.firstElementChild,label)
}
const driveStats=document.createElement('div')
driveStats.id='perfStats'
driveStats.hidden=true
driveStats.setAttribute('aria-hidden','true')
el('hud').append(driveStats)
const showGraphics=installGraphics(saved,device,(resize=true)=>{
  if(resize){
    world?.setRange(saved.graphics.saver?'near':saved.drawDistance)
    world?.setQuality(saved.quality)
  }
  if(!saved.graphics.telemetry)stats.gpu.reset()
  save()
  sync()
})
function restoreMotion(){
  if(!motion&&saved.useMotion)input.motion(true)
}
const hearts=installHearts(el('hud'))
let garageFromRoom=false,lastHits=0,lastLink=0,lap=0,countdown=0
function openParty(){
  if(phase==='menu'){
    if(saved.quickMode==='solo')document.querySelector('[data-net=global]').click()
    toRoom()
  }
}
const friends=installFriends(saved,{
  notify,
  create(){openParty();room.hostInvite();lobbyProfile.show()},
  join(token,ticket){openParty();room.joinInvite(token,ticket);lobbyProfile.show()}
})
const trial=()=>begin({wide:true,ghostRun:true})
const practice=(index,retry=false)=>{
  if(retry&&(!playing()||race.lesson?.index!==index||!canRetry()))return
  begin({slide:true,lesson:index,keepSteering:retry})
}
const eventMenu=()=>{race=new Race();flow=0;screenChange('events')}
const lessonsMenu=()=>{race=new Race();flow=0;screenChange('academy')}
const academy=installAcademy(saved,save,{leave:eventMenu,play:practice,back:lessonsMenu})
const passMenu=()=>{selectPass(0);race=new Race();flow=0;screenChange('touge')}
const mountain=installTouge(saved,{launch:(event,direction,ghost)=>begin({slide:true,route:{event,direction,ghost}}),close:eventMenu,school:lessonsMenu,menu:passMenu,
  online(direction){toRoom();room.choose({length:-4,direction,challenge:true})}})
const ghost=createGhost(saved,notify,trial)
const replay=instantReplay(saved,()=>world,()=>{last=0;dirtyFrame=true},radio)
const meet=installMeet({
  saved,notify,
  clear(){input.clear();showAssist(false)},
  signal(type){
    if(type==='horn'&&race.arena?.active&&!race.arena.owner){radio.horn();race.arena.honk(0)}
    else if(type==='horn'&&race.match?.battle)race.match.battle.honk(race)
    else if(race.match?.convoy)race.match.convoy.action(type)
    else if(type==='horn')radio.horn()
  }
})
// A secondary finger need not produce a compatibility click on iOS.
// Trigger on contact, keep pointer ownership independent of pedals, and
// reserve zero-detail clicks for keys, accessibility and gamepad actions.
function rideButton(id,start,release=()=>{}){
  const button=el(id),hud=el('hud'),held=new Map()
  function cancel(e){
    if(!held.size)return
    if(e?.pointerId!==undefined)held.delete(e.pointerId)
    else held.clear()
    if(held.size)return
    button.classList.remove('active')
    release()
  }
  function bind(owner){
    owner.onpointerdown=e=>{
      if(!playing()||e.button!==0||touchLayout.editing||held.has(e.pointerId))return
      e.preventDefault()
      e.stopPropagation()
      const first=held.size===0
      held.set(e.pointerId,{owner,type:e.pointerType})
      try{owner.setPointerCapture(e.pointerId)}catch{}
      button.classList.add('active')
      if(first)start()
    }
    owner.onclick=e=>{
      if(e.detail||!playing()||touchLayout.editing||held.size)return
      start()
      release()
    }
    owner.onlostpointercapture=e=>cancel(e)
  }
  bind(button)
  hud.addEventListener('hudcontroladded',({detail})=>{if(detail.action===id)bind(detail.button)})
  hud.addEventListener('hudcontrolremoved',({detail})=>{
    if(detail.action!==id)return
    for(const [pointer,contact] of held)if(contact.owner===detail.button)cancel({pointerId:pointer})
  })
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,cancel,true)
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&e.isPrimary===true)
      for(const [pointer,contact] of held)if(contact.type==='touch')cancel({pointerId:pointer})
  },true)
  window.addEventListener('blur',()=>cancel())
  window.addEventListener('pagehide',()=>cancel())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  return cancel
}
const clearHorn=rideButton('driveHorn',()=>{if(!countdown)el('meetHorn').click()})
rememberPreferenceDefaults(saved)
const room=online(saved,{
  ghost,friends,crewProfile:openCrew,warmCity:ms=>cityAssetsAvailable()?world.warmCity(ms):null,networkChanged:()=>presence.networkChanged(),activeRace:()=>race,arrived,horn:level=>radio.horn(level),
  onPhysics:applyPhysics,recordChange:(i,d)=>standings.refresh(i,d),
  rideOffline(){
    // Shared traffic stays on its current clock. An abandoned network run
    // must not replace a solo checkpoint or become a ranked solo run.
    if(!race.openLAN)return
    race.match=race.openLAN=null
    race.lanFallback=true
    el('warp').hidden=true
    sync()
    notify('Network unavailable · Continuing solo')
  },
  live(open,match,start){
    if(match?.city)wireCity(match)
    if(open.rules.length===-5&&race.city&&race.openLAN?.instant&&open.instant){
      race.openLAN=open
      race.seed=open.id
      race.match=match
      if(start){
        match.attachRolling(race,start)
        race.trafficOffset=start.time-race.time
        race.streets?.join(start.street,race.time)
      }
      if(start?.front)acceptFront(race,start.front,true)
      else if(start||!race.front){
        const prior=race.weather?.mode??'clear'
        race.front=undefined
        setWeather(race,open.rules.weather)
        if(race.weather)race.weather.offset=race.trafficOffset||0
        if(prior!==(race.weather?.mode??'clear'))race.onClimate?.(prior,true)
      }
      if(match&&phase==='pause')room.setPaused(true)
      sync()
      room.driveVisible(playing())
      return
    }
    if(open.host&&race.openLAN&&race.seed===open.id){
      // Attach and detach a guest without touching the host's moving car.
      race.match=match
      if(match&&phase==='pause')room.setPaused(true)
      if(!match){setRear(false);el('warp').hidden=true}
      sync()
      room.driveVisible(playing())
      return
    }
    if(open.rules.length===-5)return beginCity(match,open,start)
    const mountain=open.rules.length===-4
    begin({slide:open.rules.length===-1||mountain,match,wide:open.rules.length===-2,open,start,
      route:mountain?{event:'practice',direction:open.rules.direction}:null})
  },
  save,changeCar:delta=>workshop.change(delta),paired:connected=>presence.update(phase,connected),openGarage(){garageFromRoom=true;screenChange('garage')},
  launch(match){if(match.city)beginCity(match);else begin({slide:match.drift,match,wide:match.arcade})},stop:toRoom,exit:home,finish:duelResults,teamFinish,passFinish,
  pause,unlock(){radio.unlock();restoreMotion()},available:()=>!!world&&!lost&&!document.hidden,notify
})
ghost.install()
function parkCity(retrying=false){
  clearHorn()
  clearRewind()
  // The map and standings take over the controls without changing phase.
  // An old key/tap cannot start rewinding after that overlay closes.
  rewindKey=rewindTap=rewindConsumed=false
  finishRewind()
  if(retrying)input.restart()
  else input.clear()
  setRear(false)
  showAssist(false)
}
function openCrew(){
  if(playing()&&race.city&&race.match?.drivers?.length&&!cityMap.visible&&!meet.studio&&!replay.active)lobbyProfile.show()
}
const lobbyProfile=installLobby({
  room,friends,enter:openParty,phase:()=>phase,saved,game:()=>race,park:parkCity,openMap:()=>cityMap.open(),
  onEdit(){
    save()
    if(saved.quickMode==='global')presence.networkChanged()
  }
})
const presence=installPresence(friends,()=>saved.quickMode!=='solo',
  ()=>saved.quickMode==='global'?saved.globalGroup:saved.lanGroup,()=>saved.quickMode==='global',{
    identity(){
      if(typeof saved.visitSeed!=='string'||!/^[a-f0-9]{32}$/.test(saved.visitSeed)){
        saved.visitSeed=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
        save()
      }
      return {nick:saved.shareVisits===false?'':room.profile.self.nick,seed:saved.visitSeed}
    },
    update:lobbyProfile.visits
  })
el('nick').addEventListener('change',()=>{if(saved.quickMode==='global')presence.networkChanged()})
presence.update(phase)
const showNavigation=navigation(saved,save,presence)
const cameraLab=installDeveloperMenu({build:__RIDE_BUILD__,onCamera(id){
  world?.setDevCamera(id==='off'?saved.advancedCamera:id)
  dirtyFrame=true
}})
cameraEditor=installAdvancedCamera({saved,save,onCamera:camera,onOrder:()=>{}})
const {spot:linkedSpot,mountain:linkedMountain}=markRide()
function watchLeader(trace){
  if(!playing()||replay.active||race.match?.battle?.running||race.arena?.active)return
  const road=passIndex,live=race
  pause()
  replay.watch(trace,()=>{
    selectPass(road)
    workshop.refresh()
    queueMicrotask(()=>{if(phase==='pause'&&race===live&&!document.hidden)resume()})
  })
}
const standings=passBoards(saved,()=>race,parkCity,(m,i,d)=>room.recordChange(m,i,d),watchLeader,restartPass,save,(variant,key)=>world.warmGhost(variant,key))
const cityMap=installCityMap({saved,save,radio,notify,game:()=>race,travel:goSpot,startPass:enterPass,startStandaloneDescent:enterStandaloneDescent,standaloneBlock:standaloneCityBlock,standings,watchLeader,
  park:parkCity
})
const cityAssetMessage='City assets could not load. Reload the game to retry.'
function cityAssetsAvailable(){
  if(world.cityVisualStatus!=='failed')return true
  notify(cityAssetMessage,6500)
  return false
}
const hangar=installHangar({game:()=>race,notify,launch(id,where,active,exit){
  radio.unlock()
  localRidePreparation.start({
    active,
    valid:()=>!!world&&!lost&&!document.hidden&&phase===(where==='city'?'drive':where)&&
      (where==='city'||cityAssetsAvailable()),
    warm:()=>{
      if(where==='city')return true
      const view=visibleView()
      const craft=!inCabin(view)&&view!=='bonnet'?id:0
      return world.warmCity(8,null,craft)
    },
    settled:exit,
    launch:()=>enterHangarRide(id,where)
  })
}})
const underwater=()=>race.match?.rules.abyss??race.openLAN?.rules.abyss??saved.abyss
const rev=installRev(saved,radio)
const previewPaint=(variant,color,stripe,rims,plate,kit,ink)=>{
  if(pair&&phase==='garage')pairFinish(saved,null)
  else if(pair&&variant===saved.variant)color=paintOf(driverFinish(saved))
  const look=nitroLook(saved,variant)
  world?.customize(variant,color,stripe,rims,plate,kit,ink,look)
  replay.setFinish(variant,color,stripe,rims,plate,kit,ink,look)
  if(phase==='garage')dirtyFrame=true
}
const workshop=garage(saved,(...args)=>{previewPaint(...args);rev.refresh();save()},previewPaint,rev,setupAction=>{const durable=saveWithSetupGuard(setupAction);if(durable)rev.refresh();return durable})
const meter=el('nitro').querySelector('em')
const amount=el('nitro').querySelector('b')
let renderedNitroFill,renderedNitroPercent
let lastPass=0, lastClose=0, lastLanding=0, splashUntil=0, zone=false
function celebrate(message){
  text(el('pass'),message)
  splashUntil=race.time+1.06
}
const label=[...el('names').children]
const totals=driveReadouts(el('distance'),el('rank'),el('speed').querySelector('b'),{number,distance,formatTime})
const flowDisplay=el('flow'),flowTitle=flowDisplay.firstElementChild,streak=flowDisplay.querySelector('b')
const fpsOptions=el('fpsOptions').children
const fps=fpsMeter(el('fps'),()=>({
  profile:displayProfile(saved),target:world.target,
  requested:renderPlan(device,saved.quality,saved.graphics).target,
  peer:pair?.active?pair.cap:0
}))
const pcHud=desktop(el('hud'))
const gauge=el('angleMeter')
const showDriftGauge=driftGauge(gauge,saved)
const driftToggle=document.createElement('button')
driftToggle.id='cityDriftToggle'
function driftVisibility(){
  driftToggle.setAttribute('aria-pressed',String(!saved.hideCityDrift))
  driftToggle.textContent='Drift score'
  driftToggle.title='The City gauge appears while sliding by default. Mountain passes keep it visible.'
}
driftToggle.onclick=()=>{saved.hideCityDrift=!saved.hideCityDrift;driftVisibility();save()}
el('cityDisplays').append(driftToggle)
const radarButton=document.createElement('button')
radarButton.id='cityRadarToggle'
function showRadarSetting(){
  radarButton.setAttribute('aria-pressed',String(!saved.hideCityRadar))
  radarButton.textContent='City radar'
}
radarButton.onclick=()=>{saved.hideCityRadar=!saved.hideCityRadar;showRadarSetting();save()}
driftToggle.after(radarButton)
showRadarSetting()
driftVisibility()
const rewind=new DriveRewind()
const rewindTag=document.createElement('div')
rewindTag.id='rewindTag'
rewindTag.hidden=true
el('hud').append(rewindTag)
let rewindKey=false,rewindTap=false,rewindConsumed=false,rewindFinger=false
const clearRewind=rideButton('driveRewind',()=>{rewindFinger=rewindTap=true},()=>{rewindFinger=false})
const rewindButton=el('driveRewind')
function showRewind(){
  const hide=!allowsRewind(race)||!!(countdown||race.match?.battle?.running||meet.studio)
  if(hide!==rewindButton.hidden){
    if(hide)clearRewind()
    rewindButton.hidden=hide
  }
}
function allowedRecovery(g){
  return (allowsRewind(g)||g.course&&passEnabled(g))&&!rewind.active&&!g.player.airborne
}
function hasRecoverButton(){
  return passEnabled(race)||freeRoadRecovery(race,pair?.active)
}
function recoverSoloRoad(fromPause=false){
  const result=recoverFreeRoad(race,pair?.active)
  if(result!==true){if(result)notify(result,1000);return}
  if(fromPause)resume()
  input.recover()
  showAssist(false)
  didRecoverPosition()
  notify('Back on the road',900)
}
function didRecoverPosition(){
  // Lockstep mountain queues the input; its actual executed tick owns the pulse.
  if(!race.match?.mountain)startRecovery(race.player)
  showRecoveryWings(el('hud'),radio,saved.smooth,!inCabin(visibleView())&&visibleView()!=='bonnet'&&!race.player?.prototype)
}
function finishRewind(){
  if(!rewind.active)return
  localFlightPose.clear()
  rewind.end(race)
  room.setPaused(false)
  clock.reset()
  lastLanding=race.player.landings
  lastHits=race.hits||0
  rewindTag.hidden=true
  el('hud').classList.remove('rewinding')
  dirtyFrame=true
}
function scrub(dt){
  const down=rewindKey||rewindFinger||!!drivingPad()?.buttons[10]?.pressed||rewindTap
  rewindTap=false
  if(!down)rewindConsumed=false
  const allowed=down&&!race.match?.battle?.running&&!rewindConsumed&&!cityMap.visible&&!standings.visible&&!lobbyProfile.visible&&!meet.studio&&!countdown
  if(!allowed||rewind.owner!==race||rewind.active&&rewind.match!==race.match){
    finishRewind()
    return false
  }
  if(!rewind.active){
    if(!rewind.begin(race)){
      rewindConsumed=true
      notify(allowsRewind(race)?'Drive a little farther first':'Rewind is for free rides',1250)
      return false
    }
    showAssist(false)
    room.setPaused(true)
    rewindTag.hidden=false
    el('hud').classList.add('rewinding')
    radio.chord([76,71,64],.045,.16)
  }
  rewind.step(race,Math.min(.075,dt))
  if(race.match)idleDrive(race,clock,performance.now(),true)
  else race.time+=dt
  text(rewindTag,'REWIND   −'+rewind.seconds.toFixed(1)+' s')
  return true
}
const keyActions={KeyC:3,KeyF:5,KeyM:8,KeyX:12,KeyY:13,BracketLeft:1,BracketRight:15}
const mirrorKeys=new Set()
window.addEventListener('keyup',e=>{
  if(keys.code(e.code)==='KeyQ')rewindKey=false
  if(mirrorKeys.delete(e.code)&&!mirrorKeys.size&&!rearTouches.size&&!padMirror)setRear(false)
},true)
const phoneFeel=installPhoneFeedback(saved,save)
const pollGamepad=installGamepad({
  saved,save,layoutEditor:touchLayout,ride:()=>race,rev:rev.gamepad,
  garage:()=>phase==='garage',changeCar:offset=>workshop.change(offset),
  menuRadio:()=>phase==='menu'&&!lobbyProfile.visible&&!meet.studio,
  driving:()=>playing()&&!cityMap.visible&&!standings.visible&&!lobbyProfile.visible&&!meet.studio&&!replay.active,
  connected(on){
    gamepadActive=on
    pcHud.gamepad(on)
    input.clear()
    sync()
    dirtyFrame=true
  },
  action:index=>{
    if(index===13&&onPass(race))restartPass()
    else driveAction(index)
  }
})
function driveAction(index){
  if(index===1)streams.step(-1)
  if(index===15)streams.step()
  if(index===3)camera()
  if(index===4){padMirror=true;setRear(true)}
  if(index===5)toggleAssist()
  if(index===8&&race.city)cityMap.open()
  if(index===8&&race.course)standings.open()
  if(index===9)pause(true)
  if(index===10)rewindTap=true
  if(index===12){
    // Shared free Highway already supports recovery from physical controls.
    // Keep that policy; the new HUD and Pause actions are for local drives.
    if(!race.city&&!race.course&&(race.match||race.openLAN)&&(arcade()||drift())){
      if(playing()&&canRetry()&&allowedRecovery(race)&&!race.match?.battle?.running){
        resetRoadCar(race)
        input.recover()
        showAssist(false)
        didRecoverPosition()
        notify('Back on the road',900)
      }
    }else recoverCity()
  }
  if(index===13){
    if(!el('quickChat').hidden)el('quickChat').click()
    else if(race.city)openCrew()
    else catchUp()
  }
  if(index===14)el('meetHorn')?.click()
}
function showAssist(on){
  assisted=on
  const button=el('autoDrive')
  button.setAttribute('aria-pressed',String(on))
  text(button.firstElementChild,arcade()&&!race.handling?'Auto':'Gas lock')
  text(button.lastElementChild,on?'On':'Off')
  button.setAttribute('aria-label',on?'Tap to turn off cruise':'Swipe up or down to enable cruise or press '+keys.label('KeyF'))
}
function toggleAssist(){
  if(!playing()||race.trial)return
  showAssist(!assisted)
  celebrate(assisted?(arcade()&&!race.handling?'Auto drive':'Gas locked'):'Manual')
}
function sizeControl(){
  el('controlSize').value=saved.controlSize
  text(el('padValue'),saved.controlSize+'%')
  el('hud').style.setProperty('--padScale',saved.controlSize/100)
}
function activeRules(){return race.openLAN?.rules??race.match?.rules}
function canAdjustAssists(){
  return !isSoloNitroPractice(race)&&!race.match&&!race.openLAN&&(!race.course||race.pass?.event==='practice')
}
function selectablePhysics(){
  if(phase!=='pause')return driveOptions(-1)
  if(isSoloNitroPractice(race)||race.lesson||race.trial||race.match?.mountain||race.pass&&race.pass.event!=='practice')return []
  const rules=activeRules()
  if(rules){
    if(!freeHandling(rules.length)&&!race.openLAN)return []
    if(rules.physics!=='personal'&&!(race.openLAN??race.match).host)return []
  }
  return driveOptions(race.city?-5:race.course?-4:rules?.length).filter(id=>
    id!=='personal'&&(id!=='noobies'||!race.surface||hasDriverSport(race.surface.version)))
}
function appliedPreset(rules){
  if(!rules||rules.physics==='personal')return saved.handling
  return rules.physics??driveOptions(rules.length)[0]
}
function applyPhysics(preset){
  const previous=race.handling
  const exitingRush=previous==='adrenaline'&&preset!=='adrenaline'
  if(!chooseDrive(race,preset,saved.tuning?.[saved.variant],saved.analog,true))return
  if(race.city){
    // One Daily attempt belongs to one handling setup. Retire it at the
    // accepted change, not the next tick: two Pause edits can cancel out.
    if(previous!==race.handling)race.daily?.fail(race.time,'Handling changed')
    if(exitingRush)race.settle=race.player.v>16||race.player.airborne
    cityMap.attach(race)
  }
  race.events?.reset(race)
  input.clear()
  showAssist(false)
  storeRun()
  sync()
}
function cameraControls(){
  saved.view=drivingView(saved.view)
  const fp=inCabin(visibleView())&&!race.lookBack&&!race.player?.prototype
  const mode=control()
  wheel.side=saved.wheelSide
  wheel.enabled=fp&&mode==='wheel'
  el('hud').classList.toggle('cockpit',fp)
  el('hud').dataset.control=mode
  el('hud').dataset.rimSide=wheel.side
  el('arrows').hidden=mode==='thumb'||mode==='wheel'
  el('pedals').hidden=mode==='thumb'
  // Explicit Thumb can also keep its fixed pad in the cockpit.
  el('thumbGuide').hidden=mode!=='thumb'||fp&&!saved.analog.fixedPad
  el('wheelGuide').hidden=choice()!=='wheel'
  el('padLabel').hidden=choice()!=='thumb'
  el('speed').hidden=fp
}
function sync(){
  syncPassRadio(race,phase)
  totals.reset()
  const slide=drift(),wide=arcade(),match=race.match
  el('turnPass').hidden=!(phase==='pause'&&race.pass?.event==='practice'&&!race.openLAN&&!race.match)
  dirtyFrame=true
  sizeControl()
  showFirstDriveCoach()
  showAssist(assisted)
  const hud=el('hud')
  const analog=!!race.handling
  const prefs=phase==='pause'?race.handling||'classic':saved.handling
  const info={
    classic:'Lane assist and Auto on the highway. Mountain practice uses '+driveLabel(handlingFor(saved,-4))+'.',
    downhill:'Downhill steering, boost and power delivery. Keep full freedom to turn and reverse.',
    adrenaline:'Hold gas and steer into a slide. Tap nitro as you straighten for an extra kick.',
    sport:phase==='pause'&&race.surface&&!hasDriverSport(race.surface.version)?'Archived Sport. This resumed run keeps its original steering.':
      'Driver-led handling. Catch the tail with countersteer and balance the slide on the throttle.',
    noobies:'The previous Sport steering assists help catch and steady slides. Public records are off.',
    pro:'Less steering help. Catch slides with countersteer.'
  }
  const modes=selectablePhysics()
  el('citySetup').hidden=phase!=='settings'
  const citySelection=saved.adrenaline?'adrenaline':saved.cityDownhill?'downhill':'base'
  text(el('citySetupChoice'),citySelection==='base'?'Default':driveLabel(citySelection))
  for(const button of el('cityPreset').children)button.setAttribute('aria-pressed',String(button.dataset.value===citySelection))
  text(el('cityTuneInfo'),citySelection==='base'?`Default uses ${driveLabel(handlingFor(saved,-4))} handling in the city.`:info[citySelection])
  el('city').classList.toggle('charged',saved.adrenaline)
  if(!el('city').classList.contains('sharedRide'))text(el('city').querySelector('span'),saved.adrenaline?'Adrenaline':saved.cityDownhill?'Downhill setup':'Open city')
  const policy=phase==='pause'&&activeRules()
  const shared=policy&&policy.physics!=='personal'
  const context=!modes.length?policy?'Host rules':'Event rules':shared?'Handling · Applies to everyone':'Driving style'
  text(el('handlingTitle'),context)
  for(const button of el('handlingMode').children){
    const value=button.dataset.value
    button.setAttribute('aria-pressed',String(value===prefs))
    button.disabled=!modes.includes(value)
    button.hidden=button.disabled&&value!==prefs
  }
  const ranking=phase==='pause'&&!policy&&!race.course&&!race.city&&!race.lesson&&!race.trial&&!race.lanFallback
  const note=ranking?(race.mixed?' Records off for this run.':' Changing style turns records off for this run.'):
    shared?' Stock car setup.':policy?' Only your car changes.':''
  text(el('handlingInfo'),info[prefs]+note)
  el('driveSetup').hidden=prefs==='classic'
  text(el('driveSetupMode'),driveLabel(prefs))
  text(el('assistScope'),phase==='pause'&&!canAdjustAssists()?
    'This run uses fixed assists. Changes apply in solo driving and practice.':
    '100% keeps the preset’s assistance. Reduce it to take more control.')
  hud.classList.toggle('analog',analog)
  el('handbrake').hidden=!analog
  hud.classList.toggle('slide',slide)
  hud.classList.toggle('arcade',wide)
  hud.classList.toggle('duel',!!match)
  hearts(race.player.lives,match?.rules.lives,saved.smooth,!!match&&!slide&&!wide&&!race.city&&playing())
  showDriftGauge(race,slide,standings.run)
  el('driftNote').hidden=!race.judge
  el('rival').hidden=!match
  if(match){
    el('rival').querySelector('i').className='pilot p'+match.friend.hero
    text(el('rival').querySelector('span'),match.friend.nick)
  }
  roster(race,playing(),wide,slide)
  text(label[0],match?.friend.nick??race.ghost?.friend.nick??'Nova')
  el('autoDrive').hidden=!!race.trial
  for(let i=1;i<=2;i++)text(label[i],match?.extras?.[i-1]?.friend.nick??(i===1?'Kiro':'Sol'))
  text(el('distance').previousElementSibling,slide?'Score':'Distance')
  text(el('rank').previousElementSibling,slide?'Lap':wide?'Score':match?'Goal':'Place')
  text(el('flow').querySelector('span'),slide?'Drift':wide?'Chain':'Flow')
  text(el('thumbGuide').firstElementChild,slide||wide||!saved.analog.pushNitro?'↑ Gas':'↑ Nitro')
  text(el('thumbGuide').lastElementChild,slide&&!analog&&saved.analog.driftPull?'↓ E-brake':'↓ Brake')
  text(el('nitro').querySelector('strong'),slide&&!analog?'E-brake':'Nitro')
  el('nitro').setAttribute('aria-label',slide&&!analog?'Hold handbrake':'Hold for nitro')
  text(el('home'),race.pass?'Touge':race.lesson?'Lessons':race.openLAN&&!match?'End ride':match||race.trial?'Lobby':'Save & exit')
  text(el('retry'),match?'Lobby':'Race again')
  text(el('back'),match?'Leave room':'Menu')
  el('restart').hidden=!(slide||wide)||!!match||!!race.openLAN
  el('driftSummary').hidden=!(slide||wide)
  if(wide)text(el('driftSummary'),'Free Roam · Best '+number(recordStore(saved,race).arcadeBest)+' pts · Hits '+race.hits+' · Prisms '+race.prisms+' · Top chain '+race.bestCombo)
  if(slide&&!race.lesson&&!race.course)text(el('driftSummary'),'Switchback · '+number(race.score)+' pts · Best chain '+number(Math.max(race.bestChain,recordStore(saved,race).driftBest)))
  text(el('objective'),race.trial?'Ghost sprint · Reach 1 km. The clock starts when you move. Auto is disabled.':wide&&match?
    'Brake to wait. Pause ghosts your car. Hold '+keys.label('KeyV')+' or tap the mirror to look back. Catch up ('+keys.label('KeyT')+') appears 160 m behind. Active cars always make contact.':wide?'Collect three gold prisms to refill nitro. Link jumps and close passes within 5s. Hits break your chain. Auto steers and drives. Brake to cancel.':slide?'Switchback · Turn in and tap the handbrake. Add gas to hold the slide. Countersteer to catch it. Wall hits break your chain.':
    match?'Outdistance your friend. Watch the gap. Cars make contact while driving.':'Race three rivals or pick Free Roam for eight lanes, hills and unlimited hits. Tap the drivers to hide the standings.')
  text(el('best'),distance(recordStore(saved,{handling:saved.handling==='classic'?null:saved.handling}).best))
  const fixed=phase==='pause'
  const skiesNow=fixed?race.weather?.mode??'clear':saved.weather
  text(el('weatherLabel'),fixed?'This ride · '+weatherName(skiesNow):'Free ride weather')
  el('weatherMode').hidden=fixed
  for(const b of el('weatherMode').children)b.setAttribute('aria-pressed',String(b.dataset.value===skiesNow))
  const weatherTip=fixed?'Road grip '+Math.round((race.weather?.grip??1)*100)+'%'+(race.city?' · Map → Weather':' · Set weather before starting.'):
    skiesNow==='cycle'?'Sunset, showers, mist and dawn. The host sets the weather.':
    skiesNow==='rain'?'Wet road · Brake early and ease onto the gas.':
    skiesNow==='mist'?'Low visibility and slightly less grip.':'Dry road with full grip. Matches and lessons stay dry.'
  text(el('weatherTip'),weatherTip)
  world?.weatherEffects(saved.rainFX)
  world?.cityCameraShake(saved.cityCameraShake!==false,saved.passCamera===true)
  el('passCamera').setAttribute('aria-pressed',String(saved.passCamera===true))
  el('cityCameraShake').setAttribute('aria-pressed',String(saved.cityCameraShake!==false&&!saved.smooth))
  el('motionNote').hidden=!saved.smooth
  for(const id of ['music','effects','smooth','rainFX'])el(id).setAttribute('aria-pressed',String(saved[id]))
  for(const id of ['drawDistance','controls','track','dashboard','wheelSide']){
    for(const button of el(id).children){
      const value=id==='track'&&saved.station?null:id==='controls'?choice():saved[id]
      button.setAttribute('aria-pressed',String(button.dataset.value===value))
    }
  }
  el('sensor').hidden=!motion
  const location=worldName(saved.abyss)
  text(el('route').querySelector('span'),location)
  text(el('highwayWorld'),location)
  text(el('eventWorld').querySelector('b'),location)
  el('arcade').dataset.world=saved.abyss==='crown'?'moon':saved.abyss?'neon':'isles'
  cameraControls()
  el('sensitivity').value=saved.sensitivity
  for(const button of el('camera').children)button.setAttribute('aria-pressed',String(button.dataset.value===activeCamera()))
  el('switchView').title=cameraLabel(activeCamera())
  cameraEditor?.refresh(activeCamera())
  el('menuVhs').setAttribute('aria-pressed',String(saved.menuVhs))
  const audible=!saved.muted&&(saved.music||saved.effects)
  el('sound').querySelector('use').setAttribute('href',audible?'#i-sound':'#i-muted')
  el('sound').setAttribute('aria-label',audible?'Mute sound':'Enable sound')
  el('muteAll').setAttribute('aria-pressed',String(!audible))
  text(el('muteAll'),audible?'Mute all':'Unmute')
  el('recoverCity').hidden=!hasRecoverButton()
  el('pauseRecover').hidden=phase!=='pause'||!freeRoadRecovery(race,pair?.active)
  el('rear').hidden=!(match?.arcade||race.city)
  el('speed').hidden=inCabin(visibleView())&&!race.lookBack&&!race.player?.prototype
  showGraphics()
  driveStats.hidden=!saved.graphics.telemetry||!playing()
  const meterMode=savedMeterMode(saved)
  for(const button of fpsOptions)button.setAttribute('aria-pressed',String(button.dataset.value===meterMode))
  fps.show(playing()&&driveStats.hidden?meterMode:'off')
  const guide=control()==='motion'?'Tilt to steer. Hold Nitro to boost. Tap Recenter to reset tilt.':
    control()==='thumb'?'Drag anywhere to steer. Hold Nitro to boost. Slide up for gas, down to brake. Lift to settle into the nearest lane.':
    'Hold arrows to steer, Gas to accelerate or Brake to slow down. Hold Nitro to boost.'
  const slideHelp=control()==='thumb'?'Drag to steer, up for gas, slightly down to brake, further down for the handbrake.':'Tilt or hold arrows to steer. Hold Gas and tap E-brake to slide.'
  const arcadeHelp=control()==='thumb'?'Hold Nitro to boost. Slide up for gas, down to stop. Drag sideways to steer. Lift to coast.':'Steer with arrows or tilt. Hold Gas to drive, Brake to stop.'
  text(el('guide'),(slide?slideHelp:wide?arcadeHelp:guide)+(wide||!hudItemVisible(saved.hudVisibility,'autoDrive')?'':' Gas lock holds the throttle until you brake.'))
  if(prefs!=='classic'){
    text(el('objective'),slide?'Turn in and tap E-brake. Steer against the slide and feed in gas to hold it.':'Slide up to accelerate, down to brake. Release to coast.')
    text(el('guide'),(control()==='thumb'?'Drag sideways to steer.':'Use the arrows or tilt to steer.')+' Hold E-brake to break rear grip. Use Nitro for extra power.')
  }
  if(slide&&analog&&control()==='thumb'&&saved.analog.driftPull)text(el('guide'),'Steer and pull beyond full brake for E-brake. Slide up to release and add gas. ')
  if(race.lesson){
    el('driftSummary').hidden=true
    text(el('objective'),'Drift Academy · Tap the circular arrow to retry. Practice leaves your saved drive and records intact.')
    text(el('restart'),'Retry')
  }else text(el('restart'),'Restart')
  if(race.course){
    const timed=race.pass?.event==='attack'||match?.versus&&!match.practice
    text(el('distance').previousElementSibling,match?.tandem?'Team':timed?'Time':'Score')
    text(el('rank').previousElementSibling,match?.tandem?'Role':timed?'Hits':'Route')
    text(el('objective'),(passes[race.course.index]?.[0]??'Midnight Touge')+' · '+(race.course.direction===1?'Downhill':'Uphill')+' · '+(timed?'Each hit adds 2 seconds.':'Brake before hairpins and accelerate out.'))
    if(race.course.index===cathedralDescentIndex&&!match)text(el('objective'),'Eclipse Cathedral · Explore Gothic / Neon / Astral valleys. Change routes at the shared plazas.')
    if(race.course.index===basslineDescentIndex&&!match)text(el('objective'),'Bassline Highway · Architecture follows audible radio bass and frequency bands. Two pulse ramps.')
    if(match?.versus)text(el('objective'),(passes[race.course.index]?.[0]??'Midnight Touge')+' · '+(match.practice?'Free practice together. Follow the gap to find your friend.':'Fastest corrected time wins. Rail hits add 2 seconds. Six-minute limit.')+' Leave room for contact.')
    if(match?.tandem)text(el('objective'),'Tandem · '+(match.lead?'Lead and set the line.':'Follow your friend’s line.')+' Hold matching slides '+(match.practice?'5–24':'5–16')+' m apart. Line up your white marker with the pink partner marker. Swap roles in Lobby.')
    el('driftSummary').hidden=true
  }
  if(race.returnCity)text(el('home'),'Return to City')
  if(race.openLAN&&race.course)text(el('home'),match?'Lobby':'End ride')
  if(race.openLAN&&race.course)text(el('objective'),'Open Downhill · Open the ride panel for friends, messages or a timed duel.')
  else if(race.openLAN)text(el('objective'),slide?'Free Drift · Endless laps. Open the ride panel for friends and duels.':'Open Free Roam · Open the ride panel for friends, messages and duels. Use Lobby to change rules.')
  hud.classList.toggle('city',!!race.city)
  el('cityStop').hidden=!race.city
  if(race.city){
    text(el('home'),match||race.openLAN?'Lobby':'Menu')
    text(el('restart'),race.player.ridge?'Restart pass':'Retry spot')
    el('restart').hidden=!!match
    if(isSoloNitroPractice(race)){
      text(el('home'),'End test drive')
      text(el('objective'),'Nitro test drive · Solo City, Sport handling. Records and saved parking stay unchanged.')
    }else text(el('objective'),'Tap the district name for the map, local scores and your Challenges switch. Go now returns you to a starting point. Brake at rest to reverse.')
    text(el('thumbGuide').firstElementChild,'↑ Gas')
  }
  const test=race.city&&race.player.prototype
  hangar.sync(test)
  showRewind()
  if(test){
    text(el('restart'),'Restart test ride')
    text(el('objective'),rideNames[test]+' · Open the city map and choose Hangar to switch rides or return to your car.')
  }
  const handbrakeOnly=slide&&!analog
  text(el('wheelGuide'),wheelGuide(saved.analog)+' Chase view uses Thumb.')
  if(choice()==='wheel')text(el('guide'),el('wheelGuide').textContent)
  else if(coarse&&!race.trial){
    if(analog&&control()==='thumb'&&saved.analog.pushNitro)text(el('guide'),el('guide').textContent+' At full gas, push farther up for nitro.')
    if(hudItemVisible(saved.hudVisibility,'autoDrive'))text(el('guide'),el('guide').textContent+' Swipe up or down on '+(wide&&!analog?'Auto':'Gas lock')+' to cruise. Tap it or brake to stop cruise.')
  }
  if(!race.returnCity&&(race.lanFallback||race.quickStart))text(el('home'),'Menu')
  if(race.openLAN?.host&&!match)text(el('home'),'End ride')
  if(race.city&&race.openLAN?.instant)text(el('home'),'Save & exit')
  if(!saved.station)text(el('radioStatus'),saved.track==='classic'?'Original Highway theme · 100 BPM · Default':'Afterglow · 126 BPM · Reactive underwater mix')
  streams.update(phase)
  if(playing()||!touchLayout.editing)touchLayout.apply()
}
function screenChange(next,keepSteering=false,holdPassGas=false){
  if(next!=='settings')remoteLab?.close()
  settleResults=null
  phonePressure.reset()
  const previous=phase
  localLaunch.cancel()
  localFlightPose.clear()
  if(split&&next!=='menu')split.stop()
  pair?.phase(next,race)
  touchLayout.cancel()
  phoneFeel?.stop()
  clearHorn()
  clearRewind()
  rewindKey=rewindTap=rewindConsumed=false
  if(rewind.active)finishRewind()
  // BFCache keeps the same ride; a replaced ride must release its history.
  if(rewind.owner&&rewind.owner!==race)rewind.release()
  radio.listen(false)
  if(previous==='garage'&&next!=='garage'){workshop.leave();rev.stop()}
  if(next==='garage')rev.refresh()
  replay.show(next,race)
  standings.close()
  if(next!=='drive')standings.hide()
  cityMap.close()
  cityMap.clear()
  setRear(false)
  rearTouches.clear();rearTapEligible=false
  mirrorKeys.clear()
  padMirror=false
  el('warp').hidden=true
  phase=next
  if(next!=='room')lobbyProfile.close()
  if(next==='menu')lobbyProfile.badge()
  meet.update(race,false)
  presence.update(next,room.paired)
  if(next==='menu')offerSave()
  academy.show(next,race,models[saved.variant][0])
  mountain.show(next,race)
  room.show(next==='room')
  room.driveVisible(playing())
  if(holdPassGas&&previous==='drive'&&next==='pause')restartInput.pause(race)
  else{
    restartInput.leave()
    if(keepSteering&&previous==='drive'&&next==='drive')input.recover()
    else input.clear()
  }
  showNavigation(next)
  el('menu').hidden=next!=='menu' && next!=='settings' && next!=='events'
  el('menu').inert=next!=='menu'
  buildStatus.show(next==='menu'&&!split)
  el('garageHangar').hidden=garageFromRoom
  el('garage').hidden=next!=='garage'
  el('hud').hidden=!playing()
  if(!playing())clearRecoveryWings()
  el('veil').hidden=next==='menu'||next==='garage'||playing()
  el('options').hidden=next!=='settings'&&next!=='pause'
  el('results').hidden=next!=='results'
  el('pauseButtons').hidden=next!=='pause'
  const onlinePause=next==='pause'&&(race.openLAN||race.match)
  text(el('optsTitle'),onlinePause?'Ghost pause':next==='pause'?'Paused':'Settings')
  el('pauseHint').hidden=!onlinePause
  if(onlinePause)text(el('pauseHint'),!race.match||freePause(race.match)?
    'Your car is a ghost. Others keep driving. Resume here with brief contact protection.':
    'The race continues. Your car brakes and the clock keeps running.')
  el('options').scrollTop=0
  last=0
  fps.reset()
  if(playing())stats.reset()
  idleTime=playing()?0:.12
  if(!playing())radio.tick(0,race.player,flow,false)
  document.activeElement?.blur()
  sync()
  if(next==='settings')el('close').focus({preventScroll:true})
  else if(previous==='settings'&&next==='menu')el('settings').focus({preventScroll:true})
}
function savedRun(){
  try{return restoreCheckpoint(localStorage.getItem(runKey))}catch{return null}
}
function offerSave(){
  const run=savedRun()?.race
  el('continueRun').hidden=!run
  if(run)text(el('continueRun').querySelector('b'),(run instanceof Arcade?'Free Roam':run instanceof Drift?'Drift':'Race')+(run.handling?' · '+run.handling:''))
}
function clearRun(){
  try{localStorage.removeItem(runKey)}catch{}
}
function storeRun(){
  if(race.city||race.course||race.lesson||race.openLAN||race.match||race.trial||race.lanFallback||!race.player.alive)return
  const json=checkpoint(race,{flow,combo,sincePass,recordAtStart,abyss:saved.abyss,mixed:!!race.mixed})
  if(json)try{localStorage.setItem(runKey,json);return}catch{}
  notify('Run could not be saved. Check device storage.')
}
function continueRun(){
  const run=savedRun()
  if(!run||!world||lost)return
  race=run.race
  const {player:p}=race
  const extra=run.extra
  if(extra.mixed===true)Object.defineProperty(race,'mixed',{value:true,configurable:true})
  saved.variant=p.variant
  if([true,false,'crown'].includes(extra.abyss))saved.abyss=extra.abyss
  workshop.refresh()
  restoreMotion()
  radio.unlock()
  flow=Number.isFinite(extra.flow)?extra.flow:0
  combo=Number.isInteger(extra.combo)?extra.combo:0
  sincePass=Number.isFinite(extra.sincePass)?extra.sincePass:100
  recordAtStart=Number.isFinite(extra.recordAtStart)?extra.recordAtStart:saved.best
  lastHits=drift()?race.hits:p.hits
  lastLink=race.switches||0
  lastPass=p.passes||0
  lastClose=p.closePasses||0
  lastLanding=p.landings||0
  lap=Math.floor(p.s/courseLength)
  clock.reset()
  countdown=splashUntil=0
  assisted=false
  alone=race.bots.every(b=>!b.alive)
  zone=worldAt(p.s,underwater())
  nextCheckpoint=race.time+8
  nextSave=p.s+200
  input.recenter()
  screenChange('drive')
  hud()
}
function persist(){
  if(race.city||race.course||race.lesson||race.trial||race.openLAN||race.lanFallback||race.mixed)return
  const personal=recordStore(saved,race)
  if(arcade()){
    if(race.score>personal.arcadeBest){personal.arcadeBest=race.score;save()}
    return
  }
  if(drift()){
    if(race.bestChain>personal.driftBest){personal.driftBest=race.bestChain;save()}
    return
  }
  if(race.match&&!race.match.rules.traffic)return
  if(race.player.s>personal.best){personal.best=race.player.s;save()}
}
// The mountain road is an adjacent terrain with its own solver, weather
// and checkpoints. Keep the parked city game in memory for the return.
function chooseSummit(){
  if(phase!=='menu'||split||el('summits'))return
  localLaunch.cancel()
  const modal=document.createElement('dialog')
  modal.id='summits'
  modal.innerHTML='<header><b>MOUNTAIN PASSES</b><small>2.4 km · '+(saved.quickMode==='solo'?'Solo practice':!navigator.onLine?'Offline · Solo':saved.quickMode==='lan'?'LAN':'Global online')+'</small><button aria-label="Close">×</button></header><nav aria-label="Direction"><button data-side="1">↓ Downhill</button><button data-side="-1">↑ Uphill</button></nav><div></div>'
  const shared=linkedMountain()
  let direction=shared?.direction??(saved.passDirection===-1?-1:1),sharedButton
  const sides=modal.querySelectorAll('nav button')
  function choose(value){
    direction=value
    modal.classList.toggle('uphill',direction<0)
    for(const side of sides)side.setAttribute('aria-pressed',String(+side.dataset.side===direction))
  }
  for(const side of sides)side.onclick=()=>choose(+side.dataset.side)
  choose(direction)
  modal.querySelector('button').onclick=()=>modal.close()
  const list=modal.querySelector('div')
  function selected(){
    modal.onclose=null
    modal.close()
    modal.remove()
  }
  for(const [index,[name,angles]] of passes.entries()){
    const button=document.createElement('button')
    const card=mountainCard(index,angles,mountainSkies[index][3])
    button.dataset.routeId=mountainRoute(index).id
    if(card.family)button.dataset.course=card.family
    const branches=(card.branches??[]).map(({color,points})=>'<polyline fill="none" stroke="'+color+'" stroke-width="1.7" points="'+points+'"/>').join('')
    button.innerHTML='<svg viewBox="0 0 120 32" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" opacity="'+(branches?0.42:1)+'" points="'+card.line+'"/>'+branches+'</svg>'+name+'<small>'+card.subtitle+(isLocalPass(index)?' · Solo':'')+'</small>'
    if(index===shared?.index){
      sharedButton=button
      button.querySelector('small').append(' · Shared')
    }
    button.onclick=()=>{
      selected()
      mountain.free(direction)
      saved.passDirection=direction
      saved.mountainPass=index
      save()
      quickDrive(-4)
    }
    list.append(button)
  }
  modal.onclose=()=>modal.remove()
  document.body.append(modal)
  modal.showModal()
  sharedButton?.focus()
  standings.warm(false,()=>modal.open)
}
function turnPass(){
  const direction=-race.course.direction
  const {s,x}=race.player
  begin({slide:true,route:{event:'practice',direction,quick:true,pass:passIndex,returnCity:race.returnCity}})
  race.player.s=Math.max(0,Math.min(tougeLength-.1,tougeLength-s%tougeLength))
  race.player.x=-x
  race.curvature=race.course.curvature(race.player.s)
  notify(passes[passIndex][0]+(direction===1?' · Downhill':' · Uphill'),1800)
}
const saveCityParking=createCityParkingSave(saved,save)
const rememberCity=options=>saveCityParking(race,options)
function recoverCity(){
  if(!playing()||!canRetry()||!hasRecoverButton())return
  if(!passEnabled(race))return recoverSoloRoad()
  if(race.player.prototype)return selectRide(race.player.prototype,true)
  if(race.course||race.player.ridge){
    if(!race.city&&!allowedRecovery(race))return
    if(!(race.match?.mountain?race.match.resetPass(false):standings.run?.recover(race,resetRoadCar))){
      notify('Wait for a clear lane',1000)
      return
    }
    input.recover()
    showAssist(false)
    didRecoverPosition()
    notify('Back on track · Clock running',1000)
    return
  }
  const spot=race.recoveryPoint()
  if(!spot){notify('No clear road found',1000);return}
  if(!goSpot(race.lastStop,{...spot,vista:race.lastVista},false,true))return
  race.daily?.fail(race.time,'Recovered')
  race.player.invulnerable=2
  didRecoverPosition()
  notify('Back on the road',1000)
}
bindRideTap(el('recoverCity'),recoverCity,()=>playing()&&canRetry()&&hasRecoverButton())
function afterCityTravel(retry=false,deferDrive=false,keepSteering=false){
  clock.reset()
  lastLanding=race.player.landings
  lastHits=race.hits
  zone=race.district
  // A steering-preserving recovery plays its own cue after successful travel.
  if(!keepSteering)radio.chord(zones[zone].chord)
  if(retry){
    parkCity(true)
    flow=0
    dirtyFrame=true
  }else{
    showAssist(false)
    if(!deferDrive)screenChange('drive',keepSteering)
  }
}
function enterPass(gate,direction,retry=false){
  if(!race.city||!gate||race.arena?.active||race.match?.battle?.current||race.player.prototype)return false
  if(!race.startRidge(gate,direction)){notify('Start lanes busy · Try again',1500);return false}
  afterCityTravel(retry)
  standings.tick(race)
  notify(gate.name+(direction===1?' · Downhill':' · Uphill'),1100)
  return true
}
function canRetry(){
  if(countdown||rewind.active||replay.active||lost||document.hidden)return false
  if(phase==='pause')return true
  return playing()&&!cityMap.visible&&!standings.visible&&!meet.studio&&!lobbyProfile.visible&&!hangar.visible&&
    !touchLayout.editing&&el('quickPhrases')?.hidden!==false
}
function restartPass(){
  if(!onPass(race)||!canRetry())return
  const run=standings.run
  return restartInput.retry(race,drive=>{
    if(phase==='pause')resume()
    if(!playing()||race!==drive)return false
    if(race.city){
      const gate=ridgeOf(race.player)
      return !!gate&&enterPass(gate,retryDirection(race,run),true)
    }
    if(!race.course)return false
    if(race.match?.mountain){
      if(!race.match.resetPass(true))return false
      parkCity(true)
    }else{
      const lobby=race.openLAN??race.match
      const lane=lobby?(lobby.host?-1.9:1.9):pair?.active?-1.9:0
      resetPassCar(race,true,lane)
      parkCity(true)
      standings.tick(race)
      clock.reset()
      if(race.match){
        race.match.lastSend=-Infinity
        race.match.localSafeUntil=performance.now()+1500
      }
    }
    lap=lastLink=flow=0
    lastHits=race.hits
    notify('Back at the start',1000)
    return true
  },!pair?.active)
}
function enterHangarRide(id,where){
  if(where==='city'){selectRide(id);return}
  // The stored parking pose is needed by Return to car, but is never
  // shown on this path. Commit the drive HUD/input only on the final ride.
  beginCity(null,null,null,undefined,true)
  if(race.player.ridge)goSpot('orbital',null,true)
  if(!selectRide(id))screenChange('drive')
}
function selectRide(id,recovery=false){
  const keepSteering=recovery&&playing()&&race.player.prototype===id
  if(!race.city||!race.testRide(id)){
    notify('Finish the event before changing rides')
    return false
  }
  race.inspecting=false
  zone=race.district
  if(keepSteering)showAssist(false)
  else parkCity()
  clock.reset()
  lastLanding=race.player.landings
  lastHits=race.hits
  flow=0
  screenChange('drive',keepSteering)
  if(recovery)didRecoverPosition()
  else radio.chord([45,52,59,64],.07,.08)
  notify(id?rideNames[id]+' · Map → Hangar to switch':'Back in your car',1600)
  return true
}
function goSpot(id,destination=null,deferDrive=false,keepSteering=false){
  if(!race.city)return false
  if(race.arena?.active){notify("Retire from Last Light to travel");return false}
  const seat=race.match?.seat??0
  if(!race.travel(id,seat,destination)&&(keepSteering||!race.travel(id,seat)))return false
  if(race.match){race.match.localSafeUntil=performance.now()+1500;race.match.lastSend=-Infinity}
  afterCityTravel(false,deferDrive,keepSteering)
  if(!race.events?.enabled)notify(zones[eventById[id].zone].name,1150)
  return true
}
function standaloneCityBlock(route){
  return cityDescentBlock(race,route.name,!!pair)
}
function enterStandaloneDescent(index){
  const route=cityStandaloneDescent(index)
  return !!route&&enterCityDescent(index,()=>standaloneCityBlock(route))
}
function enterCityDescent(index,blocked){
  if(!world||lost||document.hidden||phase!=='drive'||blocked())return false
  // Keep the ordinary durable park for the menu/reload path. A direct
  // return uses this exact outbound pose, not whichever route was last
  // chosen in the Downhill menu or a subsequent preferences write.
  const options={leaveUnstartedDaily:true},park=cityParkingPose(race,options)
  if(!park){notify('Return to a regular City drive to park here',2200);return false}
  rememberCity(options)
  begin({slide:true,route:{event:'practice',direction:1,quick:true,pass:index,returnCity:park}})
  return true
}
function returnFromCityDescent(){
  const park=race.returnCity
  if(!park||phase!=='pause'||!world||lost||document.hidden)return false
  selectPass(0)
  beginCity(null,null,null,undefined,false,park)
  return true
}
function wireCity(match){
  match.onMove=()=>{
    cityMap.close()
    lobbyProfile.close()
    input.clear()
    showAssist(false)
    clock.reset()
    flow=0
    lastHits=race.hits
    notify('Regrouped · '+(ridgeOf(race.player)?.name??zones[race.district].name),1600)
  }
}
function beginCity(match=null,open=null,start=null,nitroRule,deferDrive=false,returnPark=null){
  if(match)wireCity(match)
  if(!world||lost)return
  restoreMotion()
  radio.unlock()
  const policy=(open??match)?.rules.physics
  const practice=!match&&!open&&nitroRule===soloNitroBoost
  const preset=practice?'sport':!policy||policy==='personal'?handlingFor(saved,-5):policy
  race=new City(open?.id??match?.id??crypto.getRandomValues(new Uint32Array(1))[0],saved.variant,preset,
    practice?null:saved.tuning?.[saved.variant],saved.analog,match,open,nitroRule)
  setWeather(race,open||match?(open??match).rules.weather:saved.weather)
  cityMap.attach(race)
  combo=flow=splashUntil=0
  countdown=0
  const linked=!returnPark&&!practice&&(!open&&!match||open?.host&&open.instant)?linkedSpot():null
  const park=practice?null:returnPark??saved.cityPark
  if(!linked&&!match&&park&&Object.hasOwn(eventById,park.spot)&&[park.x,park.z,park.altitude,park.azimuth].every(Number.isFinite)&&Math.max(Math.abs(park.x),Math.abs(park.z))<=1080)goSpot(park.spot,cityParkMatchesLayout(park)?park:null,deferDrive)
  else goSpot(linked||'glass',null,deferDrive)
  if(start)match.pair(race,start)
  if(practice)notify('Nitro test drive · Solo City · No records',2500)
  race.arena.onStart=()=>{
    parkCity()
    lastLanding=race.player.landings
    lastHits=race.hits
    clock.reset()
    zone=race.district
    radio.chord([43,55,62,70],.054,.057)
  }
}
function quickDrive(mode){
  if(!world||lost)return
  localLaunch.cancel()
  pair?.prepare(mode)
  const localRoute=mode===-4&&isLocalPass(saved.mountainPass)
  const lan=saved.quickMode!=='solo'&&!localRoute
  if(lan&&room.quickDrive(mode))return
  if(mode===-1)begin({slide:true})
  else if(mode===-5)beginCity()
  else if(mode===-4){
    const direction=saved.passDirection===-1?-1:1
    mountain.free(direction)
    begin({slide:true,route:{event:'practice',direction,quick:true,pass:saved.mountainPass}})
  }
  else begin({wide:true})
  if(lan&&navigator.onLine)notify('Network unavailable · Driving solo')
}
// A settings/event control retains its own phase guard. Only the City
// menu has a parking target, split prewarm, and selectable network mode.
function warmCityFrom(id,from,launch){
  if(phase!==from||!world||lost)return
  const b=el(id)
  if(b.disabled)return
  radio.unlock()
  const status=b.querySelector('[data-city-loading]'),subtitle=status?.previousElementSibling
  b.disabled=true
  localRidePreparation.start({
    valid:()=>phase===from&&!lost&&!document.hidden&&cityAssetsAvailable(),
    warm:()=>world.warmCity(8,null,0,true),
    waiting:()=>{
      if(!status||!status.hidden)return
      b.setAttribute('aria-busy','true')
      status.hidden=false;subtitle.hidden=true
    },
    settled:()=>{
      b.disabled=false
      if(status&&!status.hidden){
        status.hidden=true;subtitle.hidden=false
        b.removeAttribute('aria-busy')
      }
    },
    launch
  })
}
click('startNitroPractice',()=>warmCityFrom('startNitroPractice','settings',()=>beginCity(null,null,null,soloNitroBoost)))
click('city',()=>{
  if(!world||lost||phase!=='menu')return
  radio.unlock()
  const card=el('city'),caption=card.querySelector('span')
  const label=caption.textContent,network=saved.quickMode
  card.disabled=true
  localRidePreparation.start({
    valid:()=>phase==='menu'&&!lost&&!document.hidden&&network===saved.quickMode&&cityAssetsAvailable(),
    warm:()=>world.warmCity(8,cityParkMatchesLayout(saved.cityPark)?saved.cityPark:null,0,true)&&(!pair||pair.warm(7)),
    waiting:()=>{caption.textContent='Preparing streets…'},
    settled:()=>{caption.textContent=label;card.disabled=false},
    launch:()=>quickDrive(-5)
  })
})
function begin({slide=false,match=null,wide=false,ghostRun=false,open=null,start=null,lesson=null,route=null,keepSteering=false}={}){
  if(!world||lost)return
  if(!match)restoreMotion()
  radio.unlock()
  const seed=ghostRun?314159:open?.id??match?.id??crypto.getRandomValues(new Uint32Array(1))[0]
  assisted=false
  nextCheckpoint=8
  if(!route&&!open&&!match&&!ghostRun&&lesson===null)clearRun()
  const rules=open?{...open.rules,seat:open.host?0:1}:ghostRun?{seat:0,traffic:false}:match?{...match.rules,seat:match.seat??(match.host?0:1)}:null
  if(wide&&rules&&!ghostRun)rules.plaza=true
  race=wide?new Arcade(seed,saved.variant,rules??(pair?.requested?{seat:0,traffic:true,plaza:true}:null)):slide?new Drift(seed,saved.variant):new Race(seed,saved.variant,rules)
  selectPass(route?.pass??open?.rules.pass??match?.rules.pass??0)
  if(match?.mountain)match.setup(race)
  else if(!route)race.match=match
  if(open)race.openLAN=open
  if(route){
    race.quickStart=!!route.quick||open?.instant===true
    if(route.returnCity)race.returnCity=route.returnCity
    const setup=open?{preset:open.rules.physics}:{preset:handlingFor(saved,-4),tuning:saved.tuning?.[saved.variant],analog:saved.analog}
    startPass(race,route.event,route.direction,setup,route.ghost)
    if(open){
      race.match=match
      race.pass.started=true
    }
  }else if(!ghostRun&&!match?.mountain){
    const preset=lesson!==null&&saved.handling==='classic'?'sport':appliedPreset(rules)
    chooseDrive(race,preset,saved.tuning?.[saved.variant],saved.analog)
    if(lesson!==null)startLesson(race,lesson)
  }
  if(ghostRun)ghost.start(race)
  if((open||match)&&slide&&!match?.mountain)race.player.x=(open??match).host?-1.9:1.9
  if(start)placeGuest(race,start)
  const cruise=!ghostRun&&lesson===null&&!match?.mountain&&(wide||slide&&(!route||route.event==='practice')&&(!match||open))
  if(cruise)setWeather(race,rules?rules.weather:saved.weather)
  countdown=match&&!open?3:0
  lastHits=lastLink=0
  lap=slide?Math.floor(race.player.s/courseLength):0
  lastPass=lastClose=lastLanding=splashUntil=0
  zone=underwater()
  recordAtStart=recordStore(saved,race).best
  nextSave=200
  alone=false
  clock.reset()
  combo=flow=0
  sincePass=100
  input.recenter()
  el('notice').hidden=true
  screenChange('drive',keepSteering)
  hud()
}
function pause(manual=false){
  if(!playing())return
  // Resume, tab suspension, an interruption, a replay and unrelated rides
  // never latch Gas. Only a deliberate pause of the same mountain run may
  // park a still-live contact until the player chooses Restart.
  const holdPassGas=manual===true&&canRetry()&&!pair?.active&&
    (onPass(race)||!!(race.course&&race.pass&&!race.match&&!race.openLAN))
  finishRewind()
  rememberCity()
  room.setPaused(true)
  if(race.match||race.openLAN)showAssist(false)
  persist()
  storeRun()
  screenChange('pause',false,holdPassGas)
}
function resume(){
  if(phase!=='pause')return
  if(document.hidden||lost){room.setPaused(true);return}
  if(idleDrive(race,clock,performance.now(),true)){
    race.match.resumePending=true
    notify('Catching up with the race…',1300)
    return
  }
  if(phase!=='pause')return
  room.setPaused(false)
  radio.unlock()
  input.recenter()
  screenChange('drive')
}
function home(){
  rememberCity()
  selectPass(0)
  race=new Race()
  flow=0
  screenChange('menu')
}
function toRoom(){
  el('summits')?.remove()
  rememberCity()
  if(race.trial)ghost.exit()
  if(race.match)persist()
  race=new Race()
  flow=0
  garageFromRoom=false
  screenChange('room')
  room.enter()
}
function passFinish(match,rating){
  if(match!==race.match)return
  const {winner,local,remote}=match.result
  const both=local.finished&&remote.finished
  text(el('resultsTitle'),winner===0?'Victory':winner===1?'Rival wins':'Draw')
  text(el('cause'),'Midnight Touge  ·  '+(match.rules.direction===1?'Downhill':'Uphill'))
  text(el('scorecard'),both?'Gap  ·  '+formatTime(Math.abs(local.ticks-remote.ticks))+'  ·  Penalties included':'Six-minute limit  ·  Distance breaks a tie')
  el('ratingChange').hidden=false
  text(el('ratingChange'),rating?'Local  ·  '+rating.rating+' MMR  ·  '+(rating.delta>0?'+':'')+rating.delta:'Practice result  ·  No MMR')
  const rows=[local,remote].map((time,i)=>{
    const row=document.createElement('div')
    if(!i)row.className='you'
    const note=document.createElement('em'),score=document.createElement('b')
    text(note,time.finished?time.penalty?'+'+time.penalty+' s':'Clean':'DNF')
    text(score,time.finished?formatTime(time.ticks):distance(time.position))
    row.append((winner===i?'★ ':'')+(i?match.friend.nick:saved.nick||'You'),note,score)
    return row
  })
  el('standings').replaceChildren(...(winner===1?rows.reverse():rows))
  radio.chord(winner===0?[64,71,76,83]:[60,64,67])
  screenChange('results')
}

function teamFinish(match) {
  if(match!==race.match)return
  const team=match.team
  solveTeamBest(match,team)
  text(el('resultsTitle'),number(team.score)+' pts')
  text(el('cause'),'Midnight Touge · Local tandem')
  text(el('scorecard'),team.duration.toFixed(1)+' s together · '+team.transitions+' synced switches · '+number(team.peak)+' best chain')
  const rows=[saved.nick||'You',match.friend.nick].map((name,i)=>{
    const row=document.createElement('div')
    if(!i)row.className='you'
    const role=document.createElement('em')
    text(role,(i===0)===match.lead?'Lead':'Chase')
    const score=document.createElement('b')
    text(score,distance(i?match.remoteDistance:race.player.s))
    row.append(name,role,score)
    return row
  })
  el('standings').replaceChildren(...rows)
  screenChange('results')
}

function solveTeamBest(match,team) {
  const valid=race.player.s>=race.course.length-.05 && match.remoteDistance>=race.course.length-.05
  const key=scoreRulesetFor(race)+'-'+race.course.direction+(race.handling==='pro'||race.handling==='noobies'?'-'+race.handling:'')
  if(!saved.tandem||typeof saved.tandem!=='object'||Array.isArray(saved.tandem))saved.tandem={}
  const previous=saved.tandem[key]
  const best=Number.isSafeInteger(previous)&&previous>=0&&previous<=1e7?previous:0
  if(valid && team.score>best){saved.tandem[key]=team.score;save()}
  el('ratingChange').hidden=false
  text(el('ratingChange'),valid?'Local best  ·  '+number(Math.max(team.score,best))+' pts  ·  No MMR':'Time limit  ·  No record')
}
function duelResults(winner,mine,theirs,rating){
  if(!race.match)return
  persist()
  el('ratingChange').hidden=!rating
  if(rating)text(el('ratingChange'),rating.rating+' MMR  ·  '+(rating.delta>0?'+':'')+rating.delta)
  text(el('resultsTitle'),winner===0?'Victory':winner===1?'Rival wins':'Draw')
  text(el('cause'),drift()?'Switchback · Drift duel':'Highway · Online duel')
  text(el('scorecard'),drift()?'Best chain '+number(race.bestChain):race.player.hits+' hits · '+race.player.passes+' passes')
  const rows=[saved.nick||'You',race.match.friend.nick].map((name,i)=>{
    const row=document.createElement('div')
    if(i===0)row.className='you'
    const score=document.createElement('b')
    text(score,metric(i?theirs:mine,drift()))
    const status=i?race.match.theirs:race.match.mine
    const state=document.createElement('em')
    text(state,status?.alive===false?'Crashed':status?.done?'Finished':'Rolling')
    row.append((winner===i?'★ ':'')+name,state,score)
    return row
  })
  el('standings').replaceChildren(...(winner===1?rows.reverse():rows))
  screenChange('results')
}
function finish(){
  el('ratingChange').hidden=true
  const p=race.player
  persist()
  clearRun()
  const run=race,timer={time:run.time}
  const standings=run.standings()
  const rank=standings.indexOf(p)
  const crash={rail:'Guardrail',rival:'Rival contact',traffic:'Traffic contact'}[p.cause]
  text(el('scorecard'),p.passes+' passes  ·  '+p.closePasses+' close  ·  '+p.landings+' jumps')
  text(el('cause'),crash+' · '+Math.round(p.impactSpeed*3.6)+' km/h')
  text(el('resultsTitle'),rank===0?'Victory':!race.mixed&&p.s>recordAtStart?'New best':'Run over')
  const rows=standings.map((car,i)=>{
    const row=document.createElement('div')
    if(car===p)row.className='you'
    const score=document.createElement('b')
    text(score,distance(car.s))
    const reason=document.createElement('em')
    text(reason,{rail:'Guardrail',rival:'Rival',traffic:'Traffic'}[car.cause]||'Rolling')
    row.append('0'+(i+1)+'   '+car.name,reason,score)
    return row
  })
  el('standings').replaceChildren(...rows)
  radio.crash()
  screenChange('results')
  if(run.bots.some(bot=>bot.alive)){
    text(el('resultsTitle'),'Finishing…')
    // The existing visible frame owns results physics too. A separate RAF
    // could continue running bots after this page had already parked.
    settleResults=()=>{
      if(!run.settleSlice(timer))return
      settleResults=null
      const board=run.standings()
      text(el('resultsTitle'),board[0]===p?'Victory':!run.mixed&&p.s>recordAtStart?'New best':'Run over')
      board.forEach((car,i)=>{
        const row=rows[standings.indexOf(car)]
        row.firstChild.nodeValue='0'+(i+1)+'   '+car.name
        text(row.querySelector('b'),distance(car.s))
        text(row.querySelector('em'),{rail:'Guardrail',rival:'Rival',traffic:'Traffic'}[car.cause])
        el('standings').append(row)
      })
    }
  }
}
function setCameraSelection(id){
  // The actual advanced rig is still the tested world camera. Chase is
  // its conventional fallback in cockpit, replay and shared view modes.
  cameraLab.clear()
  saved.advancedCamera=isAdvancedCamera(id)?id:'off'
  saved.view=saved.advancedCamera==='off'?drivingView(id):'chase'
  world?.setDevCamera(saved.advancedCamera)
  dirtyFrame=true
}
function camera(selection){
  const valid=typeof selection==='string'&&(Object.hasOwn(rideCameras,selection)||isAdvancedCamera(selection))
  const id=valid?selection:nextCamera(activeCamera(),saved.cameraOrder)
  input.changeView()
  setRear(false)
  setCameraSelection(id)
  save()
  sync()
}
const rearTouches=new Map()
let rearTapEligible=false,padMirror=false
function setRear(on){
  const active=!!(playing()&&on)
  const changed=!!race.lookBack!==active
  if(changed)input.changeView()
  if(race.match?.arcade||pair?.active&&race.duel)race.updateRear(active)
  else race.lookBack=active
  el('rear').setAttribute('aria-pressed',String(active))
  el('rearLabel').hidden=!active
  cameraControls()
  if(changed&&playing())touchLayout.apply()
}
const rearButton=el('rear')
function finishRear(id,completed){
  const contact=rearTouches.get(id)
  if(!contact)return
  rearTouches.delete(id)
  if(!completed)rearTapEligible=false
  if(rearTouches.size)return
  const tap=rearTapEligible&&completed&&contact.tap&&!contact.was&&performance.now()-contact.at<325
  rearTapEligible=false
  setRear(mirrorKeys.size||padMirror||tap)
}
function bindRear(owner){
  owner.onpointerdown=e=>{
    if(e.button!==0||rearTouches.has(e.pointerId)||!playing())return
    try{owner.setPointerCapture(e.pointerId)}catch{}
    rearTapEligible=rearTouches.size===0
    rearTouches.set(e.pointerId,{owner,type:e.pointerType,at:performance.now(),was:race.lookBack,tap:e.pointerType==='touch'||e.pointerType==='pen'})
    setRear(true)
  }
  owner.onpointerup=e=>finishRear(e.pointerId,true)
  owner.onlostpointercapture=owner.onpointercancel=e=>finishRear(e.pointerId,false)
  owner.onclick=e=>{if(e.detail===0&&!e.pointerType&&!rearTouches.size)setRear(!race.lookBack)}
  owner.oncontextmenu=e=>e.preventDefault()
}
bindRear(rearButton)
el('hud').addEventListener('hudcontroladded',({detail})=>{if(detail.action==='rear')bindRear(detail.button)})
el('hud').addEventListener('hudcontrolremoved',({detail})=>{
  if(detail.action!=='rear')return
  for(const [id,contact] of rearTouches)if(contact.owner===detail.button)finishRear(id,false)
})
window.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&e.isPrimary===true)
    for(const [id,contact] of rearTouches)if(contact.type==='touch')finishRear(id,false)
},true)
window.addEventListener('pointercancel',e=>finishRear(e.pointerId,false),true)
window.addEventListener('pointerup',e=>{
  const contact=rearTouches.get(e.pointerId)
  if(contact&&!contact.owner.contains(e.target))finishRear(e.pointerId,false)
},true)
for(const name of ['blur','pagehide'])window.addEventListener(name,()=>{
  for(const id of rearTouches.keys())finishRear(id,false)
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)for(const id of rearTouches.keys())finishRear(id,false)
})
function catchUp(){
  if(!playing()||!race.match?.arcade||countdown)return
  race.match.convoy?.action('catch')
}
function arrived(){
  meet.close()
  setRear(false)
  showAssist(false)
  flow=0
  zone=worldAt(race.player.s,underwater())
  celebrate('Caught up  ·  Shield 2s')
  radio.pass()
}
click('warp',catchUp)
click('openGarage',()=>{garageFromRoom=false;screenChange('garage')})
function leaveGarage(){if(garageFromRoom)toRoom();else screenChange('menu')}
click('leaveGarage',leaveGarage)
click('select',leaveGarage)
for(const id of ['route','eventWorld'])click(id,()=>{saved.abyss=nextWorld(saved.abyss);save();sync()})
click('events',eventMenu)
click('leaveEvents',home)
click('start',()=>begin())
click('lightSolo',()=>warmCityFrom('lightSolo','events',()=>{
  beginCity()
  if(race.player.ridge)goSpot('orbital')
  race.arena.enter(race,true,saved.lightBots!==false)
}))
click('drift',()=>quickDrive(-1))
click('explore',lessonsMenu)
click('tougeEvents',()=>{mountain.free();passMenu()})
click('downhill',()=>chooseSummit())
click('arcade',()=>quickDrive(-2))
gasLock(el('autoDrive'),()=>assisted,toggleAssist)
click('continueRun',continueRun)
bindRideTap(el('restart'),()=>{
  if(onPass(race))return restartPass()
  if(race.city&&race.player.prototype)return selectRide(race.player.prototype)
  if(race.city){
    const vista=savedVista(race.lastStop,race.lastVista)
    return goSpot(race.lastStop,vista?{...pocketEntry(vista,race.match?.seat),vista:vista.id}:null)
  }
  if(race.pass)return restartInput.retry(race,drive=>{
    if(!canRetry())return false
    // Time Attack and Slide start a new simulation instead of warping the
    // old one. A held contact may follow only the same route and objective.
    if(drive.quickStart)begin({slide:true,route:{event:'practice',direction:drive.course.direction,quick:true,
      pass:drive.course.index,returnCity:drive.returnCity}})
    else mountain.start()
    return playing()&&race!==drive&&race.course?.index===drive.course.index&&
      race.course.direction===drive.course.direction&&race.pass?.event===drive.pass.event
  },!pair?.active)
  if(race.lesson)return practice(race.lesson.index)
  if(race.trial)return trial()
  begin({slide:drift(),wide:arcade()})
},()=>phase==='pause'&&!touchLayout.editing,{secondaryOnly:true})
click('online',toRoom)
click('partyInvite',lobbyProfile.show)
click('retry',()=>race.trial?trial():race.match?toRoom():begin())
click('back',()=>{if(race.trial)toRoom();else if(race.match)room.leave();else home()})
click('home',()=>{
  if(race.returnCity)return returnFromCityDescent()
  if(race.city&&race.openLAN?.instant)return room.exitCity()
  if(race.openLAN?.host&&!race.match)return room.endSoloRide()
  if(race.openLAN||race.match||race.trial)return toRoom()
  if(race.pass&&!race.quickStart&&!race.lanFallback)return passMenu()
  if(race.lesson)return lessonsMenu()
  home()
})
click('pauseRecover',()=>{
  if(phase==='pause'&&canRetry())recoverSoloRoad(true)
})
bindRideTap(el('pause'),()=>pause(true),()=>playing()&&!touchLayout.editing,{secondaryOnly:true})
click('settings',()=>screenChange('settings'))
click('close',()=>phase==='pause'?resume():screenChange('menu'))
click('resume',()=>resume())
click('turnPass',()=>turnPass())
for(const button of el('camera').children)button.onclick=()=>{
  if(cameraLab.id!=='off'||button.dataset.value!==activeCamera())camera(button.dataset.value)
}
click('switchView',camera)
click('menuVhs',()=>{saved.menuVhs=!saved.menuVhs;save();dirtyFrame=true;sync()})
click('center',()=>{input.recenter();notify('Hold steady. Center reset.')})
el('controlSize').oninput=e=>{saved.controlSize=+e.target.value;sizeControl();save()}
function selectCitySetup(value){
  saved.adrenaline=value==='adrenaline'
  saved.cityDownhill=value==='downhill'
}
for(const button of el('cityPreset').children)button.onclick=()=>{
  selectCitySetup(button.dataset.value)
  save()
  sync()
}
for(const button of el('handlingMode').children)button.onclick=()=>{
  const preset=phase==='pause'&&race.city?button.dataset.value:presetName(button.dataset.value)
  el('driveSetup').open=preset==='pro'
  if(phase==='pause'){
    if(!selectablePhysics().includes(preset)||preset===(race.handling||'classic'))return
    const rules=activeRules()
    if(rules&&rules.physics!=='personal')return room.switchHandling(preset)
    if(race.city)selectCitySetup(preset)
    if(preset!=='adrenaline'&&preset!=='downhill')selectHandling(saved,preset)
    save()
    applyPhysics(preset)
    return
  }
  if(phase!=='settings')return
  selectHandling(saved,preset)
  save()
  sync()
}
for(const button of el('wheelSide').children)button.onclick=()=>{
  saved.wheelSide=button.dataset.value
  if(!inCabin(saved.view))setCameraSelection('cockpit')
  save()
  sync()
}
for(const button of el('dashboard').children)button.onclick=()=>{
  saved.dashboard=button.dataset.value
  setCameraSelection('cockpit')
  save()
  sync()
}
let listenUntil=0
for(const button of el('track').children)button.onclick=()=>{
  const stop=radio.audition&&saved.track===button.dataset.value
  streams.chooseLocal()
  saved.track=button.dataset.value
  saved.music=true
  saved.muted=false
  if(!saved.levels.music)notify('Raise Music in Volume mixer to listen',2600)
  sync()
  save()
  radio.unlock()
  if(!saved.backgroundMusic)radio.listen(!stop)
  listenUntil=performance.now()+10000
}
el('sensitivity').oninput=e=>{saved.sensitivity=+e.target.value;save()}
function selectControl(mode){
  input.clear()
  if(mode==='wheel'&&!inCabin(saved.view))setCameraSelection('cockpit')
  if(mode!=='motion')saved.keepThumb=mode==='thumb'
  if(mode!=='motion'){saved.control=mode;save()}
  input.motion(mode==='motion')
}
for(const button of el('controls').children)button.onclick=()=>selectControl(button.dataset.value)
for(const button of el('drawDistance').children)button.onclick=()=>{
  saved.drawDistance=button.dataset.value
  world?.setRange(saved.drawDistance)
  save()
  sync()
}
for(const b of el('weatherMode').children)b.onclick=()=>{
  if(phase!=='settings'||!skies.includes(b.dataset.value))return
  saved.weather=b.dataset.value
  save()
  sync()
}
click('passCamera',()=>{
  saved.passCamera=!saved.passCamera
  save()
  sync()
})
click('cityCameraShake',()=>{
  saved.cityCameraShake=saved.smooth||saved.cityCameraShake===false
  if(saved.cityCameraShake)saved.smooth=false
  save()
  sync()
})
for(const button of fpsOptions)button.onclick=()=>{
  const mode=button.dataset.value
  if(mode===savedMeterMode(saved))return
  saved.meter=mode!=='off'
  if(saved.meter)saved.meterMode=mode
  save()
  sync()
}
for(const id of ['music','effects','smooth','sound','muteAll','rainFX'])click(id,()=>{
  if(id==='sound'||id==='muteAll'){
    if(!saved.music&&!saved.effects){saved.music=saved.effects=true;saved.muted=false}
    else saved.muted=!saved.muted
  }else saved[id]=!saved[id]
  if(id==='music')streams.preview()
  save()
  sync()
  if(!['smooth','rainFX'].includes(id))radio.unlock()
})
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||hangar.visible||e.target?.id==='rideMessage')return
  const escape=e.code==='Escape'
  const code=keys.code(e.code)
  if(standings.visible||cityMap.visible){
    if(escape||code==='KeyM'){
      e.preventDefault()
      if(standings.visible)standings.close()
      else cityMap.close()
    }
    return
  }
  if(meet.studio){
    if(escape)meet.back()
    return
  }
  if(phase==='room'){
    if(escape)room.leave()
    return
  }
  if(escape){
    if(playing())pause(true)
    else if(phase==='pause')resume()
    else if(phase==='passResult')passMenu()
    else if(phase==='academy'||phase==='touge')eventMenu()
    else if(phase==='settings'||phase==='events')screenChange('menu')
    else if(phase==='lessonResult')lessonsMenu()
    else if(phase==='garage')leaveGarage()
    return
  }
  if(e.target.matches?.('input,textarea,select,[contenteditable]'))return
  if(phase==='menu'&&!e.defaultPrevented&&!lobbyProfile.visible&&!document.querySelector('dialog[open]')&&!el('menu').inert&&(e.target===document.body||e.target===document.documentElement||el('menu').contains(e.target))){
    const action=keyActions[code]
    if(action===1||action===15){
      if(e.code==='Space'&&e.target.closest?.('button,a,[role=button]'))return
      e.preventDefault();driveAction(action);return
    }
  }
  if(phase==='garage'&&(e.code==='ArrowRight'||e.code==='ArrowLeft'))workshop.change(e.code==='ArrowRight'?1:-1)
  if(playing()&&!lobbyProfile.visible&&!replay.active&&code){
    e.preventDefault()
    if(code==='KeyR'&&onPass(race))return restartPass()
    if(code==='KeyV'||code==='KeyR'){mirrorKeys.add(e.code);setRear(true)}
    if(code==='KeyH')el('driveHorn').click()
    if(code==='KeyT')race.city?openCrew():catchUp()
    if(code==='KeyQ')rewindKey=rewindTap=true
    if(code==='KeyB'){
      if(race.lookBack)setRear(false)
      else input.look.center()
    }
    const index=keyActions[code]
    if(index!==undefined)driveAction(index)
  }
  if(code==='KeyC'&&phase==='menu')camera()
  if(e.code==='Enter'&&document.activeElement===document.body&&phase==='results')race.trial?trial():race.match?toRoom():begin()
})
window.addEventListener('blur',()=>{
  if(!document.hidden)streams.visibility(phase,false,true)
  split?.suspendAudio?.()
  pair?.suspendAudio?.()
  pause()
})
window.addEventListener('focus',()=>{if(!document.hidden)streams.visibility(phase)})
function hide(leaving=false){
  stats.gpu.reset()
  streams.visibility(phase,leaving)
  split?.suspendAudio?.()
  pair?.suspendAudio?.()
  localLaunch.cancel()
  radio.listen(false)
  rev.stop()
  if(replay.active)replay.close()
  // An active drive saves through pause. A paused linked driver can have
  // moved since the previous save; pagehide still checks that last pose.
  if(leaving&&!playing())rememberCity()
  pause()
  cityMap.parkArt()
}
window.addEventListener('pagehide',event=>{
  if(graphicsPage.closed)return
  // Park frame submission before storage or session cleanup. Terminal
  // departure disposes the graphics and forbids late audio resume.
  try{graphicsPage.freeze(event.persisted)}finally{
    try{hide(true)}finally{
      if(!event.persisted)try{
        try{room.dispose()}finally{
          try{streams.close()}finally{
            try{split?.stop()}finally{if(pair)setTeam(null)}
          }
        }
      }finally{
        settleResults=null
        rewind.release()
        replay.tape.clear()
        graphicsStartup.abort()
        graphicsPage.close()
      }
    }
  }
})
function showPage(bfcache=false){
  if(graphicsPage.closed)return
  if(bfcache)graphicsPage.thaw(document.hidden)
  else graphicsPage.show()
  if(graphicsPage.hidden)return
  fps.reset()
  streams.visibility(phase)
}
window.addEventListener('pageshow',e=>{
  if(!e.persisted||graphicsPage.closed)return
  streams.restore()
  showPage(true)
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)try{graphicsPage.hide()}finally{hide()}
  else showPage()
  last=0
})

const parked={steer:0,throttle:0,brake:1,handbrake:0,boost:false,nitro:false}
const cityPark={...parked,brake:0}
const rideAtmosphere={stage:false,sea:0,magic:0}
function localFlight(){
  const cityFlight=!race.city||hasDrive3Rules(race.surface?.version)&&!race.player.prototype&&!race.localRiders?.length
  return playing()&&cityFlight&&!race.match&&!race.openLAN&&!race.ghost&&!race.trial&&!race.lesson&&
    !race.cinematic&&!race.lookBack&&!pair?.active&&!rewind.active&&!replay.active&&!meet.studio
}
function run(dt){
  const step=stepSeconds
  const p=race.player
  const match=race.match
  if(match){
    const now=performance.now()
    countdown=Math.max(0,Math.ceil((match.goAt-now)/1000))
    if(countdown||match.paused)return
    if(match.mine?.done){match.update(race,dt,now);return}
  }
  const checkingCrew=cityMap.visible||lobbyProfile.visible||standings.visible
  if(race.city)race.inspecting=checkingCrew
  if(checkingCrew)cityPark.brake=p.v>.25&&!p.reverse?1:0
  const state=checkingCrew?cityPark:meet.studio?parked:pair?.active?pair.state:input.sample(dt,saved.sensitivity)
  // A held dedicated pedal command must be real input for the initial
  // Academy start, just as a physical pedal is. Sample the gesture once;
  // an idle lesson still never accrues simulation time.
  const lessonReady=race.lesson&&!race.lesson.started
  if(lessonReady)input.burnout(state)
  if(race.lesson&&!activateLesson(race,state))return
  let ticks=clock.add(dt)
  if(ticks<0&&mayDropDriveTime(race)){
    // A joining phone may compile shaders for longer than the tick budget.
    // Social rides exchange poses, so never freeze the host for this. A
    // pending timed city attempt must start again after a missed interval.
    race.events?.reset(race)
    race.daily?.fail(race.time,'Interrupted run')
    dt=step
    ticks=clock.add(step)
  }
  if(ticks<0){
    if(race.pass)race.pass.invalid=true
    pause()
    notify('Drive paused after a long interruption.')
    return
  }
  if(race.handling&&canAdjustAssists()){
    const road=race.surface
    road.speedAssist=saved.analog.speedAssist
    road.lockAssist=saved.analog.lockAssist
    road.counterAssist=saved.analog.counterAssist
  }
  if(assisted){
    if(state.brake||state.handbrake){showAssist(false);celebrate('Manual')}
    else if(race.handling)state.throttle=1
    else assist(race,state,arcade(),drift())
  }
  if(!lessonReady)input.burnout(state)
  if(race.pass&&!activatePass(race,state))return
  const score=race.score
  const contactTime=match?.contact?performance.now():0
  const practice=isSoloNitroPractice(race)
  const showFlight=localFlight()
  if(!showFlight)localFlightPose.clear()
  for(let tick=0;tick<ticks&&p.alive;tick++){
    if(showFlight&&tick===ticks-1)localFlightPose.previous(race)
    const command=race.pass?passCommand(race,state):state
    if(match?.mountain)match.advance(race,state)
    else race.step(step,command)
    stepRecovery(p,step)
    if(pair?.active)pair.step()
    if(race.city&&!race.arena?.active||race.course)standings.tick(race)
    rewind.record(race)
    if(!practice)replay.tape.tick(race,command,flow,underwater(),visibleView())
    if(race.pass){
      stepPass(race)
      if(race.pass.finished){
        screenChange('passResult')
        return
      }
    }
    if(race.lesson){
      judgeLesson(race,step,state)
      if(race.lesson.failed||race.lesson.complete){
        if(race.lesson.complete)radio.pass()
        else if(race.hits)radio.crash()
        screenChange('lessonResult')
        return
      }
    }
    if(race.trial&&ghost.step(race)){
      screenChange('results')
      ghost.results()
      return
    }
    match?.contact?.step?.(race,match,contactTime)
  }
  if(match){
    match.update(race,dt,performance.now())
    if(!playing())return
  }
  if(race.city){
    if(race.hunt?.dirty){
      if(!practice)race.hunt.save()
      radio.chord([69,76,81,88],.075,.18)
      celebrate(race.hunt.left?'ReflexCore  ·  '+race.hunt.left+' left':'ReflexCore  ·  Collection complete')
    }
    if(trafficRace!==race){trafficRace=race;trafficSound=greenCount=0}
    if(race.greenStart.count>greenCount){
      greenCount=race.greenStart.count
      radio.chord([64,71,78],.047,.082)
      celebrate('Green start  ·  Nitro +16%')
    }
    if(race.trafficFlow.destroyed>trafficSound){
      trafficSound=race.trafficFlow.destroyed
      radio.crash(.56)
    }
    if(race.streets.audio){
      radio.debris(race.streets.audio)
      race.streets.audio=null
    }
    if(race.hits>lastHits){radio.crash(Math.min(1,.12+p.impactSpeed*.04));lastHits=race.hits}
    if(p.closePasses<lastClose)lastClose=p.closePasses
    if(p.closePasses>lastClose){
      lastClose=p.closePasses
      const {combo,reward}=race.trafficFlow
      celebrate('Close pass  ×'+Math.max(1,combo)+'  ·  +'+reward+'% nitro')
      radio.pass(Math.min(3,combo))
    }
    // The contact voice handles landings. Reserve the close-pass chime for traffic.
    lastLanding=p.landings
    if(zone!==race.district){
      zone=race.district
      radio.chord(zones[zone].chord,.052,.125)
    }
    const sea=p.ridge?0:oceanDepth(p.x,p.z)
    radio.tick(dt,p,0,true,sea,!p.ridge&&race.district===8?1:sea,race.weather?.rain,race.weather)
    return
  }
  if(!p.alive){if(!match)finish();return}
  if(!match&&!race.course&&!race.lesson&&!race.openLAN&&!race.trial&&race.time>=nextCheckpoint){
    persist()
    storeRun()
    nextCheckpoint=race.time+8
  }
  if(!match&&!drift()&&!arcade()&&!alone && race.bots.every(b=>!b.alive)){
    alone=true
    notify('Last driver rolling. Chase your record!')
  }
  if(p.s>nextSave){persist(); nextSave=p.s+200}
  const hits=drift()?race.hits:p.hits
  if(hits>lastHits){
    lastHits=hits
    radio.crash(race.course?Math.min(1,.17+p.impactSpeed*.075):1)
    if(drift())celebrate(race.pass?.event==='attack'||match?.versus&&!match.practice?'+2 s penalty':'Chain lost')
    else if(arcade())celebrate(p.cause==='rival'?'Bumper hit':'Impact  ·  Recover')
    else celebrate('Shield  2s')
  }
  if(drift()){
    if(race.course){
      const section=race.course.section(p.s)
      if(race.chime!==section){
        if(race.chime)radio.chord(section.start%3?[69,76,81]:[66,73,78])
        race.chime=section
      }
    }
    if(match?.tandem){
      if(match.team.transitions>lastLink){
        lastLink=match.team.transitions
        celebrate('Sync switch  +160')
        radio.pass(3)
      }
    }else if(race.switches>lastLink){lastLink=race.switches;celebrate('Linked  ×'+race.multiplier);radio.pass()}
    if(!match?.rules?.challenge&&p.s>=(lap+1)*(race.course?.length??courseLength)){lap++;celebrate((race.course?'Pass ':'Lap ')+(lap+1));persist()}
    flow+=((race.drifting?Math.min(1,.22+.17*race.multiplier):0)-flow)*(1-Math.exp(-dt*3))
    if(race.course)radio.tick(dt,p,flow,true,0,0,race.weather?.rain)
    else{
      const mix=routeAtmosphere(p.s,underwater(),rideAtmosphere)
      radio.tick(dt,p,flow,true,mix.sea,mix.magic,race.weather?.rain)
    }
    return
  }
  if(arcade()){
    if(match&&draft(race,dt,performance.now())){
      celebrate('Slipstream  ·  Nitro +')
      radio.pass(2)
    }
    if(race.score!==score){
      const prize=race.lastMove==='Prism'?'Prism '+race.collectedInSet+'/3':race.lastMove
      celebrate(prize+'  +'+race.lastAward)
      radio.pass(race.lastMove.startsWith('Prism')?race.collectedInSet:0)
    }
    const target=Math.max(match?.draft&&match.linkTime>=.55?.46:0,Math.min(1,race.combo*.2)*Math.min(1,race.comboTime))
    flow+=(target-flow)*(1-Math.exp(-dt*3))
    const mix=routeAtmosphere(p.s,underwater(),rideAtmosphere)
    if(zone!==mix.stage){zone=mix.stage;celebrate(worldName(zone))}
    radio.tick(dt,p,flow,true,mix.sea,mix.magic,race.weather?.rain)
    return
  }
  sincePass+=dt
  if(sincePass>9)combo=0
  if(p.passes>lastPass){
    combo+=p.passes-lastPass
    sincePass=0
    radio.pass()
    if(p.closePasses>lastClose)celebrate('Close pass  +22%')
    lastPass=p.passes
    lastClose=p.closePasses
  }
  if(p.landings>lastLanding){lastLanding=p.landings;celebrate('Touchdown')}
  const mix=routeAtmosphere(p.s,underwater(),rideAtmosphere)
  if(zone!==mix.stage){
    zone=mix.stage
    celebrate(worldName(zone))
  }
  const target=Math.min(1,combo*.32)*Math.min(1,Math.max(0,(9-sincePass)*.34))
  flow+=(target-flow)*(1-Math.exp(-dt*2))
  radio.tick(dt,p,flow,true,mix.sea,mix.magic,race.weather?.rain)
}
function setHudHidden(node,hidden){
  if(node.hidden!==hidden)node.hidden=hidden
}
let liveFlow
function drawFlowHud(match,slide,wide,timedSlide,streetSlide,trafficChain){
  const hidden=timedSlide?true:streetSlide||trafficChain?false:
    match?.tandem?!match.team.chain:slide?!!saved.hideCityDrift&&!race.lesson:wide?!race.combo:!combo
  setHudHidden(flowDisplay,hidden)
  // Timed passes use the pass card and drift needle. Don't format or
  // style a second score badge that cannot be seen in this drive.
  if(hidden)return
  if(race.city)text(flowTitle,streetSlide?'Drift':'Flow')
  const live=streetSlide||trafficChain?true:match?.tandem?match.team.streak>0:slide&&race.drifting
  if(live!==liveFlow){liveFlow=live;flowDisplay.classList.toggle('live',live)}
  if(trafficChain&&!streetSlide){
    text(streak,'TRAFFIC ×'+trafficChain)
    flowDisplay.style.setProperty('--comboTime',Math.max(0,race.trafficFlow.until-race.trafficFlow.clock)/6.5)
  }else if(slide){
    if(match?.tandem){
      const {chain}=match.team
      text(streak,chain?'+'+number(chain):'')
    }else text(streak,'×'+race.multiplier+(race.chain?'  +'+number(race.chain):''))
  }else if(wide&&race.combo){
    text(streak,race.combo+'  ×'+race.multiplier)
    flowDisplay.style.setProperty('--comboTime',race.comboTime/5)
  }else if(combo)text(streak,'×'+combo)
  else if(streetSlide)text(streak,'×'+(1+.25*race.line.links)+'  +'+number(Math.round(race.line.points)))
}
let lastCityHudLayer=-1
function hud(){
  const p=race.player
  const match=race.match,slide=drift(),wide=arcade()
  // A road portal can change the active layout without opening a screen or
  // toggling a timing button. A state comparison costs no DOM work per frame.
  const hideBurnout=!burnoutAvailable()
  if(burnoutButton.hidden!==hideBurnout){
    burnoutButton.hidden=hideBurnout
    if(hideBurnout)input.releaseBurnout()
    touchLayout.reflow()
  }
  const cityHudLayer=race.city?+!!p.ridge|(+!!(match||race.openLAN)<<1)|
    (+!!(race.arena?.active||race.arena?.offered)<<2):-1
  if(cityHudLayer!==lastCityHudLayer){
    lastCityHudLayer=cityHudLayer
    touchLayout.reflow()
  }
  const accent=race.city?zones[race.district].color:race.course?'#ff8daa':zone==='crown'?'#86b4ff':'#76fff0'
  room.drawPing(!!match||!!race.openLAN)
  pcHud(race,slide,wide,assisted,accent,saved.smooth)
  standings.render(race)
  meet.update(race,wide&&!race.trial&&!countdown)
  showRewind()
  if(race.lesson)academy.render(race,control()==='thumb'&&saved.analog.driftPull)
  if(!race.city)roster(race,true,wide,slide)
  if(match?.arcade){
    const leader=!countdown&&race.catchTarget(performance.now())
    setHudHidden(el('warp'),!leader)
    if(leader)text(el('warp').querySelector('b'),distance(leader.s-p.s))
  }
  setHudHidden(el('count'),!countdown)
  if(countdown)text(el('count'),countdown)
  if(match){
    hearts(p.lives,match.rules.lives,saved.smooth,!slide&&!wide&&!race.city)
  }
  if(race.course)mountain.render(race)
  totals.draw(race,slide,wide,lap,countdown)
  const trafficChain=race.city&&race.trafficFlow.combo
  const timedSlide=standings.run?.active&&(race.player.ridge||race.course)
  showDriftGauge(race,slide,standings.run)
  const streetSlide=!!(race.city&&!saved.hideCityDrift&&!race.lookBack&&!p.prototype&&!p.ridge&&!race.arena?.active&&race.events?.enabled&&
    race.line.time>.19&&!race.events.slalom&&!race.events.score)
  drawFlowHud(match,slide,wide,timedSlide,streetSlide,trafficChain)
  if(slide&&race.judge)text(el('driftNote'),splashUntil>race.time&&!saved.smooth?'':driftFeedback(race))
  const hint=el('hint')
  // Coast can present the same tank for hundreds of frames. The bar still
  // takes the exact fill, while the number only changes at whole percent.
  const fill=slide&&!race.handling?p.handbrake:p.tank
  if(fill!==renderedNitroFill){
    renderedNitroFill=fill
    meter.style.transform='scaleX('+fill+')'
  }
  const percent=Math.round(p.tank*100)
  if(percent!==renderedNitroPercent){
    renderedNitroPercent=percent
    text(amount,percent)
  }
  el('hud').classList.toggle('burning',slide&&!race.handling?p.handbrake>.1:p.nitro>.1)
  el('hud').classList.toggle('braking',p.brake>.28)
  setHudHidden(el('pass'),race.time>=splashUntil||!!saved.smooth)
  if(race.city){
    cityMap.update(race)
    showFirstDriveCoach()
    const ride=p.prototype,up=!ride&&p.ridge?drivingUp(p):undefined
    if(ride>bike)showFlightHud(ride,p)
    else text(flightHud,isSoloNitroPractice(race)?'TEST · No records':ride===bike?'Volt · Bike':
      p.ridge?(up?Math.min(100,Math.floor(p.climb*100/crest))+'% up':Math.round(p.climb)+' m to city'):'R · '+(race.hunt?.left??0)+' left')
    text(el('cityStop').firstElementChild,ride?'Hangar':roadLabel(p,up)||localPocket(p.x,p.z)?.title||districtName(p.x,p.z))
    if(match)text(el('rival').querySelector('b'),Number.isFinite(match.gap)?distance(match.gap):'…')
    setHudHidden(hint,true)
    return
  }
  if(match?.mine?.done){
    if(match.mountain){hint.hidden=true;return}
    hint.hidden=false
    el('pass').hidden=true
    text(hint,'Waiting for '+match.friend.nick+' · '+metric(match.theirs?.value??0,slide))
    return
  }
  setHudHidden(hint,true)
}
function rideArea(){
  const p=race.player
  return race.city?(ridgeOf(p)?.name??districtName(p.x,p.z)):race.course?passes[passIndex][0]:'Highway'
}
const recordRide=installRideLog(el('rideLogToggle'),el('rideLogCopy'),el('rideLogStatus'),(now,detailed)=>{
  const p=race.player,city=race.city
  const report=world?.report()
  const heap=performance.memory?.usedJSHeapSize
  const state=[phase,rideArea(),
    city?Math.round(p.x):null,Math.round(city?p.z:p.s)||0,city&&!p.ridge?Math.round(100*oceanDepth(p.x,p.z)):0,
    Math.round(3.6*p.v)||0,room.playerPing,report?.geometries??0,report?.textures??0,
    report?.cityResident??0,report?.draws??0,Number(lost),heap?Math.round(heap/1048576):null,
    report?.loadLevel,report?.targetFps,...(report?.resolution??[0,0]),
    city?(report?.cityStream?.cold??0):null,city?(report?.cityStream?.prepared??0):null,
    city?(report?.cityStream?.evicted??0):null,city?(report?.cityRiderPrep??0):null,
    report?.triangles,report?.requestedFps,report?.relief,stats.gpu.latest??null]
  const match=race.match
  let peers=0,nearest=Infinity
  if(match){
    for(const d of match.drivers??[match]){
      if(!d.lastReceived||now-d.lastReceived>1700)continue
      const gap=city?d.gap:d.remoteDistance-p.s
      if(!Number.isFinite(gap))continue
      peers++
      nearest=Math.min(nearest,Math.abs(gap))
    }
  }
  const details=[Math.round((p.azimuth??p.heading??0)*180/Math.PI),visibleView(),peers,
    nearest<Infinity?Math.round(nearest):null,saved.graphics.saver?'saver':report?.quality,
    report?.samples,city&&p.ridge?Math.round(p.climb):null,
    report?.passStream?.resident??0,report?.passStream?.built??0]
  return {state,details,audio:streams.diagnostics(),transport:transportStats,
    extra:detailed?{report,g:race,settings:saved,pad:gamepadActive,pair:!!pair?.active,slide:drift,area:rideArea,run:standings.run,inputMode:control(),inputState:input.diagnostics(),gasLock:assisted}:null}
},(signal,timing=null)=>{
  world?.measureRide(signal,timing)
  touchLayout.measureRide(timing)
  // Drop stale readings on a deep capture start and release its pending query on stop.
  if(!saved.graphics.telemetry&&(timing?recordRide.wantsGpu:!recordRide.wantsGpu))stats.gpu.reset()
},telemetryVersion)

remoteLab=installRemoteLab({build:__RIDE_BUILD__,world:()=>world,settings:()=>saved.graphics,phone:!!(device.ios||device.android),deviceTier:device.tier,quality:()=>saved.quality,
  operatorAvailable:()=>phase==='settings'&&saved.quickMode==='solo'&&!document.hidden&&!pair?.active&&!split&&!race.match&&!race.openLAN&&!replay.active&&!recordRide.active,
  available:()=>phase==='settings'&&saved.quickMode==='solo'&&!!world&&!lost&&!document.hidden&&!pair?.active&&!split&&!race.match&&!race.openLAN&&!replay.active&&!recordRide.active,
  repaint:()=>{dirtyFrame=true;last=0;idleTime=0}})

const idleRainGeometry=()=>phase==='menu'&&saved.rainFX&&!localLaunch.busy&&!el('quickPicker').open&&!el('summits')?.open
function animate(now){
  // A callback already queued before pagehide must not submit or sample.
  if(document.hidden||graphicsPage.hidden)return
  if(remoteLab?.frame(now))return
  // Detailed diagnostics opt in to a fixed-size stopwatch. Never read a
  // new clock or allocate a sample in the ordinary animation callback.
  const timing=recordRide.timing
  let kind=0
  timing?.begin(now)
  try{
    recordRide(now)
    timing?.mark(0)
    if(phase==='results')settleResults?.()
    if(lost)return
    if(!playing()&&recordRide.active)recordRide.idle()
    if(split){
      if(radio.menuMusic&&radio.ctx?.state==='running')radio.sequence(radio.ctx.currentTime)
      split.frame(now)
      return
    }
    if(pair?.active)pair.poll(now,Math.max(0,Math.min(.1,(now-last)/1000)))
    else pollGamepad(now)
    if(padMirror&&!drivingPad()?.buttons[4]?.pressed){
      padMirror=false
      if(!mirrorKeys.size&&!rearTouches.size)setRear(false)
    }
    if(radio.audition){
      if(now>=listenUntil||el('soundPage').hidden||!radio.music)radio.listen(false)
      else radio.sequence(radio.ctx.currentTime)
    }else if(radio.menuMusic&&radio.ctx?.state==='running')radio.sequence(radio.ctx.currentTime)
    if(now>=audioCheck){
      audioCheck=now+200
      const wantsAudio=playing()||phase==='garage'||replay.active
      audioGate.hidden=!(wantsAudio&&(radio.music||radio.sfx)&&radio.ctx&&radio.ctx.state!=='running')
    }
    const delta=last?Math.max(0,(now-last)/1000):1/60
    const dt=Math.max(.0001,Math.min(.1,delta))
    const mobile=!!(device.ios||device.android)
    const recovering=mobile&&playing()&&delta>=recoveryGap
    last=now
    // A sustained foreground slowdown may be reported, but never takes
    // ownership of the ride or changes the throttle, including Gas Lock.
    if(playing()&&mobile&&
       phonePressure.sample(race,delta,!!(pair?.active||replay.active||rewind.active||cityMap.visible||
         standings.visible||lobbyProfile.visible||meet.studio||hangar.visible||touchLayout.editing||
         streams.pickerOpen||input.manualDriveActive()))){
      notify('Very low frame rate. Driving continues.',6000)
    }
    if(race.city&&(playing()||phase==='pause'&&race.match?.localAway)){
      // Local starts normally arrive warm. A cold open ride spreads the
      // same CPU preparation across callbacks instead of freezing the UI.
      const city=world.requestCityVisuals(6)
      if(city!=='ready'){
        // A live invitation can enter without the menu's prewarm. Do not
        // advance a car the driver cannot yet see.
        if(city==='failed'){
          if(race.openLAN||race.match)room.leave()
          else home()
          notify(cityAssetMessage,6500)
        }
        return
      }
    }
    if(phase==='garage')rev.tick(dt)
    if(phase==='pause'&&race.match?.localAway){
      idleDrive(race,clock,now)
      if(phase==='pause'&&race.match?.resumePending)resume()
    }
    if(replay.active){replay.draw(dt,world.adapt(dt,false));return}
    idleTime+=dt
    timing?.mark(1)
    const phoneCadence=!pair?.active&&saved.graphics.target==='auto'&&!saved.graphics.saver&&
      !!(device.ios||device.android)
    if(playing()){
      // The local input, peer clock and 120 Hz accumulator run on every
      // animation callback, including frames that do not submit GPU work.
      const before=performance.now(),ticks=clock.ticks
      if(pair?.active||!scrub(delta))run(recovering&&!pair?.active?mobileRideDelta(race,delta):delta)
      if(race.city&&syncPassRadio(race,phase))streams.update(phase)
      if(pair?.active)pair.audio(dt)
      if(phoneFeel&&saved.phoneVibration!==false){
        const live=playing()&&!gamepadActive&&!race.match?.localAway&&!rewind.active&&
          !cityMap.visible&&!standings.visible&&!lobbyProfile.visible&&!meet.studio&&!touchLayout.editing
        phoneFeel.frame(now,live?race.player:null,race.warps)
      }
      const simMs=performance.now()-before
      timing?.mark(2)
      stats.simulation(simMs,clock.ticks-ticks)
      recordRide(now,simMs,undefined,undefined,undefined,clock.ticks-ticks)
      const limit=pair?.active?Math.min(world.target||Infinity,pair.cap||Infinity):world.target
      // Saver and compact Auto have a permanent 30 Hz budget. Recover
      // unused slots on irregular mobile arrivals without raising the cap.
      // A temporary Auto fallback retains its probe; explicit caps stay strict.
      const compactAuto=phoneCadence&&device.tier==='compact'&&saved.quality==='auto'&&world.requestedTarget===30
      const protectSlow=ridePacingGuard(limit,phoneCadence,world.widePassPacing,compactAuto,mobile&&!pair?.active&&saved.graphics.saver)
      if(playing()&&!pacer.due(now,limit===Infinity?0:limit,protectSlow)&&!dirtyFrame){
        timing?.mark(3)
        recordRide.skip()
        timing?.mark(10)
        kind=2
        return
      }
    }else timing?.mark(2)
    timing?.mark(3)
    const resized=world.adapt(playing()?Math.min(.15,idleTime):dt,playing(),!!(race.course||race.player.ridge),phoneCadence,pacer.callbackRate)
    timing?.mark(4)
    const showroom=phase==='menu'||phase==='garage'
    // Prepare at most one cabin stage per submitted drive frame. Never park
    // input, simulation or road rendering while the old camera is still live.
    if(!recovering&&phase!=='garage'&&driverPending()&&world.warmCockpit('driver',undefined,race.setup?.redline))sync()
    timing?.mark(5)
    // Follow the pointer at display cadence. Parked previews keep the menu's idle cap.
    const table=workshop.showroom
    const turning=phase==='garage'&&table.body&&(table.dragging||
      Math.abs(table.turn-table.angle)>.0005||Math.abs(table.lift-table.tilt)>.0005)
    const menuFps=turning?(saved.graphics.saver?30:Infinity):saved.graphics.saver?12:device.tier==='compact'?18:24
    if(!resized&&!dirtyFrame&&!playing()&&(!showroom||idleTime<1/menuFps-.001)){
      // A settings/event screen paints once, then keeps the page's ordinary
      // callback for input. Retire abandoned scenery there without a draw.
      // Pause, results and replay retain the current ride.
      if(phase==='settings'||phase==='events'||phase==='room'||phase==='academy'||phase==='touge')world.trimParkedScenery(now)
      if(!pair?.active&&!saved.smooth&&(phase==='menu'||phase==='touge'))world.warmRideEffects(false,idleRainGeometry)
      return
    }
    dirtyFrame=false
    const step=idleTime
    idleTime=0
    const timed=(!driveStats.hidden||recordRide.wantsGpu)&&playing()&&stats.gpu.begin(world.renderer)
    timing?.mark(6)
    const submit=performance.now()
    const menu=showroom||phase==='events'||phase==='settings'||phase==='room'||phase==='academy'||phase==='touge'
    if(wheel.enabled||!wheelMeter.hidden)wheelReadout()
    // Keep saved input mapping, replay capture and presets untouched. Only
    // the local single-view render is temporarily composed from the lab mount.
    const film=cameraLab.id!=='off'&&!menu&&!pair?.active&&!race.worldReplay&&!race.cinematic&&!race.lookBack&&!race.player?.prototype&&!meet.studio
    const view=film?'chase':visibleView()
    const seated=!race.lookBack&&(inCabin(view)||view==='bonnet')
    const glance=playing()&&!race.cinematic&&!meet.studio?input.look.tick(Math.min(.1,step),saved.smooth,race.player.v,seated):null
    try{
      world.draw(race,menu,view,playing()?Math.min(.1,step):showroom?Math.min(.085,step):0,flow,saved.smooth,underwater(),phase==='garage',!!race.lookBack,saved.dashboard,meet.studio,rev.preview(),glance,workshop.showroom,playing()?standings.pace(race):null,
        race.city&&!saved.graphics.saver?cityMap.summitPreview:null,!seated&&localFlight()?localFlightPose.sample(race,clock.remainder):null,
        phase==='drive'&&basslineRide(race)?streams.spectrum(now,!saved.smooth):null,titleTapeEnabled(phase,saved.menuVhs))
      if(!menu&&!film&&view!=='driver')lastOutsideDriver=view
      if(pair?.active)pair.draw(Math.min(.1,step))
    }finally{if(timed)stats.gpu.end()}
    if(playing()){
      const submitMs=performance.now()-submit
      timing?.mark(7)
      stats.record(now,submitMs)
      recordRide(now,0,submitMs,race,world)
      if(!driveStats.hidden)stats.overlay(now,driveStats,world,race.player,room.playerPing)
      timing?.mark(8)
      const stamp=recordRide.active?performance.now():0
      hud()
      if(!race.city)world.markers(label)
      const hudMs=stamp?performance.now()-stamp:0
      timing?.mark(9)
      if(stamp)recordRide.hud(now,hudMs,world,submitMs,race)
      timing?.mark(10)
      kind=1
    }
    if(playing())fps.draw(now)
    // Never start driver work while a gas input can advance the timed ride.
    // Preparation is optional: the existing picture and entry do not wait.
    if(!pair?.active&&!saved.smooth&&phase==='drive'&&race.city&&cityMap.visible&&
      race.player.v<=1&&!race.match&&!race.openLAN)world.warmRideEffects(true)
  }finally{
    timing?.end(kind,race.city?race.player.prototype:0,!!race.player.airborne)
  }
}

function setTeam(next){
  pair?.dispose()
  pair=next
  pairFinish(saved,pair?.pilot)
  const b=el('splitStart')
  b.setAttribute('aria-pressed',String(!!pair))
  el('splitLeave').hidden=!pair
  text(b.querySelector('span'),pair?'2 drivers':'Split screen')
  if(!pair){workshop.refresh();return}
  const driver=pair.pilot
  if(driver.variant!==saved.variant)workshop.change(driver.variant-saved.variant)
  if(driver.nick!==saved.nick&&(saved.nick||driver.nick!=='Player 1'))room.rename(driver.nick)
  workshop.refresh()
  pair.init({pause,notify,restartPass,canRetry,secondSeat:standings.secondSeat,look:input.look,rear:on=>{if(!!race.lookBack!==on)setRear(on)},
    secondaryLost(){
      if(pair!==next)return
      setTeam(null)
      notify('Second view was lost. Split screen is off.',4500)
    },
    map(){
      if(standings.visible)standings.close()
      else if(cityMap.visible)cityMap.close()
      else driveAction(8)
    },
    action(cmd){
      if(cmd==='Center view')input.look.center()
      else driveAction(({Camera:3,Recover:12,Horn:14,'Gas lock':5})[cmd])
    }})
  lobbyProfile.badge()
  save()
  el('city').focus({preventScroll:true})
}
click('splitLeave',()=>{setTeam(null);notify('One driver',1200)})
click('splitStart',async()=>{
  if(split||!world||!splitKeys||lost||phase!=='menu'||document.hidden)return
  const button=el('splitStart')
  const ticket=localLaunch.begin('split',()=>{button.disabled=false})
  if(!ticket)return
  const entryWorld=world
  const ownsEntry=()=>localLaunch.owns(ticket)&&world===entryWorld&&!split&&!lost&&
    phase==='menu'&&!document.hidden
  button.disabled=true
  try{
    radio.unlock()
    const {openSplit}=await import('./split-screen.js')
    if(!ownsEntry())return
    room.standDown()
    if(!ownsEntry())return
    presence.update('split',room.paired)
    input.clear()
    const armed=pair?.pilot
    if(pair)setTeam(null)
    if(!ownsEntry())return
    let opened=null
    opened=openSplit({world:entryWorld,saved,device,keys:splitKeys,save,station:delta=>streams.step(delta),arm:setTeam,armed,
      exit(message){
        if(!opened||split!==opened)return
        split=null
        buildStatus.show(phase==='menu')
        presence.update(phase,room.paired)
        workshop.refresh()
        input.clear()
        last=0
        dirtyFrame=true
        if(message)notify(message,4500)
      }})
    if(!ownsEntry()){opened.stop();return}
    split=opened
    buildStatus.show(false)
  }catch(error){
    if(!localLaunch.owns(ticket))return
    console.warn('Split screen startup',error)
    notify('Could not start split screen. Try reloading the game.',4000)
  }finally{localLaunch.finish(ticket)}
})
async function start(){
  offerSave()
  sync()
  rememberPreferenceDefaults(saved)
  if(document.hidden)graphicsPage.hide()
  if(!await graphicsPage.whenVisible())return
  const ready=await makeWorld(el('canvas'),el('dash'),wheel,device,saved.graphics,saved.quality,graphicsStartup.signal,graphicsPage.whenVisible)
  if(graphicsPage.closed){ready.dispose();return}
  world=ready
  workshop.refresh()
  world.cityCameraShake(saved.cityCameraShake!==false,saved.passCamera===true)
  world.setRange(saved.graphics.saver?'near':saved.drawDistance)
  world.setDevCamera(cameraLab.id==='off'?saved.advancedCamera:cameraLab.id)
  const recovery=graphicsRecovery(el('graphicsRecovery'),el('resume'),()=>location.reload())
  el('canvas').addEventListener('webglcontextlost',event=>{
    if(graphicsPage.closed)return
    event.preventDefault()
    if(lost)return
    lost=true
    localLaunch.cancel()
    recovery.lost()
    split?.stop()
    if(pair)setTeam(null)
    stats.gpu.reset()
    if(replay.active)replay.close()
    room.standDown()
    pause()
  })
  el('canvas').addEventListener('webglcontextrestored',()=>{
    if(graphicsPage.closed)return
    try{
      world.restoreGPU()
      cameraControls()
    }catch(error){
      console.warn('Graphics recovery failed',error)
      recovery.failed()
      return
    }
    lost=false
    dirtyFrame=true
    last=0
    recovery.restored()
    notify('Graphics restored')
  })
  if(!document.hidden&&!graphicsPage.hidden)world.draw(race,true,saved.view,0,0,saved.smooth,saved.abyss)
  graphicsPage.attach(world,document.hidden)
  // No City import or scenery work on an unplayed menu. Preparation
  // begins at a City/Hangar request or an actual peer launch.
  el('events').disabled=false
  el('tougeEvents').disabled=el('city').disabled=el('downhill').disabled=el('explore').disabled=el('arcade').disabled=el('continueRun').disabled=false
  el('start').disabled=false
  // Read-only counters for smoke tests and on-device diagnostics.
  window.highwayReport=()=>({...highwaySnapshot({build:__RIDE_BUILD__,renderer:world,stats,phase,split,pair,race,
    view:visibleView(),motion,lost,replay,saved,room,clock,flow,control:control(),underwater:underwater(),
    courseName:race.course?passes[passIndex][0]:null,meeting:!!meet.studio,standings,cityMap,arcade:arcade(),
    assisted,look:input.look,drift:drift(),rewind,transportStats,streams}),
    cameraLab:cameraLab.id,cameraSelection:activeCamera(),cameraOrder:[...saved.cameraOrder]})
  if(import.meta.env.PROD&&'serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(buildStatus.setRegistration).catch(()=>notify('Offline save unavailable'))
  }
}
start().catch(error=>{
  if(graphicsPage.closed)return
  console.error(error)
  text(el('events'),'Reload')
  el('events').disabled=false
  el('events').addEventListener('click',()=>location.reload())
  notify('Unable to load the scene. Check your connection and WebGL 2 support.',30000)
})
