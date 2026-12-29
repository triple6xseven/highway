import './tuner.css'
import './menu-radio.css'
import {guardRadioPopup} from './radio-popup-click.js'
import {RadioSwipe} from './radio-swipe.js'
import {stationArt} from './station-art.js'
import {musicLevel} from './audio.js'
import {radioPreset} from './radio-preset.js'
import {radioSpectrum} from './radio-spectrum.js'
import {playMp3} from './radio-mp3.js'
import {radioStations as stations,stationURL} from './radio-stations.js'

const ids=['',...Object.keys(stations)]
const localStation=id=>stations[id]?.local===true
const offlineStation=(id,failed)=>!!id&&(failed===id||!localStation(id)&&navigator.onLine===false)
const provider=id=>stations[id]?.provider||'Nightride FM'
const playlistFor=id=>stations[id]?.tracks
const stationName=id=>id==='plaza'||playlistFor(id)?stations[id].label:provider(id)+' · '+stations[id].label
const trackName=track=>track.artist+' · '+track.title
const playlistKind=id=>localStation(id)?'Originals':'CC0'
const playlistCredit=id=>localStation(id)?'Highway Afterglow · Original instrumental':'Free Music Archive · CC0 1.0'

export function installStreams({saved,radio,save,sync,notify}){
  // A station toggle only silences this visit. Explicit master mute and
  // a zero Music fader still take priority on the next launch.
  const preset=radioPreset(saved)
  saved.music=true
  // The title launcher opens the very same receiver used by the drive HUD.
  // It owns neither another station list nor a second audio source.
  const menuRadio=document.createElement('button')
  menuRadio.id='menuRadio'
  menuRadio.type='button'
  menuRadio.setAttribute('aria-label','Open radio player')
  menuRadio.setAttribute('aria-controls','radioPicker')
  menuRadio.setAttribute('aria-expanded','false')
  menuRadio.innerHTML=`<i class="fmBrandMark" aria-hidden="true"></i><span class="menuRadioCompact" aria-hidden="true">FM</span><span class="menuRadioCopy"><small>Radio <span></span></small><b role="status"></b></span><svg aria-hidden="true"><use href="#i-next"/></svg>`
  const menuHeader=document.querySelector('#freeRides header')
  const menu=document.getElementById('menu'),menuGrid=document.getElementById('grid')
  if(menuHeader)menuHeader.insertBefore(menuRadio,document.getElementById('rideType'))
  else menuGrid?.append(menuRadio)
  const menuName=menuRadio.querySelector('b'),menuStatus=menuRadio.querySelector('small span')
  const panel=document.getElementById('stations')
  const gesture=document.getElementById('radioGesture')
  const picker=document.getElementById('radioPicker')
  const popupClick=guardRadioPopup(picker)
  const pickerHome=picker.parentNode,pickerNext=picker.nextSibling
  const pickerOverlay=document.createElement('div')
  pickerOverlay.id='menuRadioOverlay'
  pickerOverlay.hidden=true
  menu?.append(pickerOverlay)
  const menuTop=menu?.querySelector(':scope > header')
  let menuPicker=false,menuInert=[]
  function openTitleReceiver(){
    if(!menu)return false
    menuPicker=true
    menuInert=[menuGrid,menuTop].filter(Boolean).map(el=>[el,el.inert])
    for(const [el] of menuInert)el.inert=true
    pickerOverlay.append(picker)
    pickerOverlay.hidden=false
    picker.setAttribute('role','dialog')
    picker.setAttribute('aria-modal','true')
    return true
  }
  function restoreDriveReceiver(){
    if(!menuPicker)return
    menuPicker=false
    pickerOverlay.hidden=true
    pickerHome.insertBefore(picker,pickerNext?.parentNode===pickerHome?pickerNext:null)
    picker.removeAttribute('role')
    picker.removeAttribute('aria-modal')
    for(const [el,previous] of menuInert)el.inert=previous
    menuInert=[]
  }
  const rideStations=document.getElementById('rideStations')
  const switchHint=document.getElementById('radioGestureSetting')
  const badgeToggle=document.getElementById('radioStationName')
  const background=document.getElementById('backgroundMusic')
  const hint=document.getElementById('backgroundHint')
  const remember=document.getElementById('rememberRadio')
  const circuit=document.getElementById('nightCircuit')
  const rideCircuit=document.getElementById('rideNightCircuit')
  let backgroundBeat=null,unloaded=false,blurred=false
  const faderOn=()=>(saved.levels?.music??100)>0
  const musicOn=()=>saved.music&&!saved.muted&&faderOn()
  const allowedInBackground=()=>!unloaded&&saved.backgroundMusic===true&&musicOn()
  let audibleFader=faderOn()
  // The local synth normally queues notes on animation frames. Hidden
  // tabs lose those frames. Schedule only notes, never the driving loop.
  function queueMusic(){
    if(radio.ctx?.state==='running')radio.sequence(radio.ctx.currentTime,0,0,0,0,2.4)
  }
  function backgroundClock(active){
    if(active===(backgroundBeat!==null))return
    if(active){
      queueMusic()
      backgroundBeat=setInterval(queueMusic,850)
    }else{
      clearInterval(backgroundBeat)
      backgroundBeat=null
    }
  }
  const badge=gesture.querySelector('.fmLabel')
  const compactBadge=gesture.querySelector('.fmSlide')
  badge.id='radioStationReadout'
  const card=document.getElementById('radioCard')
  const status=document.getElementById('radioStatus')
  const audio=new Audio()
  audio.preload='none'
  audio.crossOrigin='anonymous'
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  const streamStats={until:0,underruns:0}
  let pcm,context,primed=false,primeTimer,ready
  let current='',preview=false,gain,serial=0,timer,retryAudio=null
  let phase,cardTimer,metadata,maxCardTime,failed='',keepPlaying=false
  // Optional Bassline visual consumer. Sampling never changes playback or
  // unlocks audio, so silent/blocked stations cannot fake a synchronized beat.
  const meter=radioSpectrum()
  let reactiveRide=false,streamLive=false,spectrumStation=''
  const canReact=()=>reactiveRide&&phase==='drive'&&!saved.smooth&&musicOn()&&
    !unloaded&&!blurred&&!document.hidden&&(navigator.onLine!==false||!saved.station||localStation(saved.station))
  function reactive(active){
    reactiveRide=active===true
    if(!canReact())meter.release()
  }
  function spectrum(now=performance.now(),enabled=true){
    if(!enabled||!canReact()){spectrumStation='';return meter.release()}
    // Both built-in soundtracks reuse the same native music gain. A retune
    // must not treat a new song's initial level as a transient of the old one.
    const station=saved.station||saved.track
    if(station!==spectrumStation){meter.release();spectrumStation=station}
    // Both desktop media element and iOS PCM decoder feed the same gain.
    // The local path, when already selected/playing, has its own post-fader
    // music-only bus. The effects/master bus must never enter this analyser.
    const live=current===saved.station&&streamLive&&gain
    const local=(!saved.station||failed===saved.station)&&radio.music&&radio.driving&&radio.g?.radio
    return meter.sample(live||local,radio.ctx,now)
  }
  const identity=document.getElementById('radioIdentity')
  const toggleButton=document.getElementById('toggleFM')
  let trackLabel='',trackStation='',trackAt=0,playlistTrack=null
  let lastBadge=''
  function refreshBadge(){
    // A missing preference opts in to the station readout on every HUD.
    // Keep an explicit compact or hidden choice without touching playback.
    const visible=(saved.stationLabel??true)&&!saved.hideRadioGesture
    gesture.classList.toggle('withStation',visible)
    badgeToggle.setAttribute('aria-pressed',String(visible))
    if(!visible)gesture.removeAttribute('aria-describedby')
    else if(!gesture.hasAttribute('aria-describedby'))gesture.setAttribute('aria-describedby',badge.id)
    const id=saved.station,offline=offlineStation(id,failed)
    const source=offline?'classic':id||saved.track
    if(source!==lastBadge){
      lastBadge=source
      const art=stationArt(source),tone=stations[source]?.tone||'#ffc786'
      badge.firstElementChild.innerHTML=art
      // Compact is a layout choice, not a different station. Retain the
      // exact original badge glyph even when its title has to fit elsewhere.
      compactBadge.innerHTML=art
      compactBadge.style.setProperty('--tone',tone)
      badge.querySelector('strong').textContent=stations[source]?.label??(source==='classic'?'Classic':'Afterglow')
      badge.style.setProperty('--tone',tone)
    }
    const label=!musicOn()?'MUTED':offline?'OFFLINE':!id?'LOCAL':
      current===id&&streamLive?(playlistFor(id)?'PLAYLIST':'ON AIR'):'TUNING'
    if(badge.querySelector('small').textContent!==label)badge.querySelector('small').textContent=label
    if(phase==='menu'){
      // Show the actual tuned preset even when its audio falls back to Classic.
      const name=stations[id]?.label||(saved.track==='classic'?'Classic':'Afterglow')
      menuRadio.dataset.station=id
      if(menuName.textContent!==name){
        menuName.textContent=name
        menuRadio.style.setProperty('--station-tone',stations[id]?.tone||'#ffc786')
      }
      if(menuStatus.textContent!==label)menuStatus.textContent=label
    }
  }
  badgeToggle.onclick=()=>{
    saved.stationLabel=badgeToggle.getAttribute('aria-pressed')!=='true'
    if(saved.stationLabel)saved.hideRadioGesture=false
    save()
    sync()
  }
  function reportTrack(id,label){
    trackLabel=label
    trackStation=id
    trackAt=performance.now()
    card.lastElementChild.textContent=label
    if(!picker.hidden)renderReceiver()
  }
  // The now-playing value comes only from the active transport. In the
  // iOS path the worker sends the cue at its audible clock position.
  function showPlaylistTrack(id,index,token){
    if(token!==serial||current!==id||saved.station!==id||!musicOn())return
    const track=playlistFor(id)?.[index]
    if(!track||playlistTrack===track)return
    playlistTrack=track
    // A track boundary is not a beat: reset the shared post-fader analyser.
    meter.release()
    if(streamLive)playlistStatus(id)
    if(!card.hidden)card.lastElementChild.textContent=trackName(track)
    if(!picker.hidden)renderReceiver()
  }
  function playlistStatus(id){
    status.textContent=stationName(id)+' · '+(playlistTrack?trackName(playlistTrack):'Playlist')+' · '+playlistKind(id)
  }
  function renderReceiver(){
    const id=saved.station,playing=musicOn()
    const offline=offlineStation(id,failed),playlist=playlistFor(id)
    const active=!!id&&!offline
    const name=active?stations[id].label:offline||saved.track==='classic'?'Classic':'Afterglow'
    const announced=active&&playlist&&current===id&&playlistTrack
    picker.style.setProperty('--fm',active?stations[id].tone:'#ffc786')
    identity.toggleAttribute('data-playlist',!!(active&&playlist))
    identity.firstElementChild.textContent=!playing?'MUTED':!active?offline?'OFFLINE · ORIGINAL':'LOCAL SOUNDTRACK':
      playlist?current===id&&streamLive?'PLAYLIST · '+playlistKind(id).toUpperCase():'PLAYLIST · TUNING':
      status.textContent.endsWith('LIVE')?'ON AIR · '+provider(id):'TUNING'
    identity.children[1].textContent=name
    const line=identity.lastElementChild
    line.textContent=active?playlist?(announced?trackName(announced):stations[id].genre+' · '+playlistKind(id)):
      (trackStation===id&&performance.now()-trackAt<110000?trackLabel:stations[id].genre):'Highway Afterglow'
    if(announced)line.title=trackName(announced)+' · '+playlistCredit(id)
    else line.removeAttribute('title')
    toggleButton.textContent=saved.music&&!saved.muted?'Mute music':'Play music'
  }
  function stop(){
    streamLive=false
    playlistTrack=null
    meter.release()
    if(!current)return
    clearTimeout(timer)
    clearTimeout(primeTimer)
    ready=null
    serial++
    retryAudio=null
    current=''
    pcm?.abort()
    pcm=null
    audio.onplaying=audio.onerror=audio.onwaiting=audio.onended=null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  function volume(){
    const audible=faderOn()
    // Crossing zero changes ownership of the decoder, not just the mix gain.
    // Other fader movements must never retune or interrupt the station.
    if(audible!==audibleFader){
      audibleFader=audible
      if(phase)update(phase)
    }
    applyVolume()
  }
  function applyVolume(){
    const level=musicLevel(saved.levels.music,true)
    audio.muted=level===0
    if(gain){
      const t=radio.ctx.currentTime
      if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(t)
      else gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(level,t,.024)
    }else audio.volume=Math.min(1,level)
  }
  function hideCard(){
    clearTimeout(cardTimer)
    card.hidden=true
    metadata?.close()
    metadata=null
  }
  function showStation(id){
    hideCard()
    card.firstElementChild.textContent=id?stationName(id):'Highway Afterglow'
    card.lastElementChild.textContent=playlistFor(id)?(current===id&&playlistTrack?trackName(playlistTrack):playlistKind(id)+' playlist · '+stations[id].genre):id?'Live radio':failed||offlineStation(saved.station,failed)||saved.track==='classic'?'Original Highway theme':'Afterglow'
    card.hidden=false
    cardTimer=setTimeout(hideCard,3000)
    maxCardTime=performance.now()+4500
    if(!musicOn()||document.hidden||blurred||unloaded||playlistFor(id))return
    if(id==='plaza'){
      const request=new AbortController()
      metadata={close:()=>request.abort()}
      fetch('https://radio.plaza.one/status-json.xsl',{signal:request.signal})
        .then(response=>response.json()).then(data=>{
          const sources=[data.icestats?.source].flat()
          const title=sources.find(source=>source?.listenurl?.endsWith('/mp3'))?.title
          if(title&&!request.signal.aborted)reportTrack(id,title)
        }).catch(()=>{})
      return
    }
    if(!id||stations[id].provider||!window.EventSource)return
    // The provider sends current tracks on connection. Close as soon as ours arrives.
    const feed=metadata=new EventSource('https://nightride.fm/meta')
    feed.onerror=()=>feed.close()
    feed.onmessage=e=>{
      if(feed!==metadata)return
      let track
      try{track=JSON.parse(e.data).find(item=>item.station===id&&item.title)}catch{return}
      if(!track)return
      feed.close()
      reportTrack(id,[track.artist,track.title].filter(Boolean).join(' · '))
      clearTimeout(cardTimer)
      cardTimer=setTimeout(hideCard,Math.max(0,Math.min(3000,maxCardTime-performance.now())))
    }
  }
  function start(id){
    meter.release()
    streamLive=false
    keepPlaying=true
    current=id
    const token=++serial,playlist=playlistFor(id)
    playlistTrack=null
    if(!ios)radio.unlock(true)
    if(!gain&&radio.ctx){
      gain=radio.ctx.createGain()
      gain.gain.value=0
      gain.connect(radio.g?.output??radio.ctx.destination)
      if(!ios)radio.ctx.createMediaElementSource(audio).connect(gain)
      audio.volume=1
    }
    applyVolume()
    const fail=()=>{
      if(token!==serial)return
      stop()
      failed=id
      sync()
      if(phase==='drive')showStation('')
      notify('Radio unavailable · Classic soundtrack',2400)
    }
    const waiting=()=>{
      if(token!==serial)return
      streamLive=false
      meter.release()
      clearTimeout(timer)
      status.textContent=stations[id].label+' · Connecting…'
      refreshBadge()
      if(!picker.hidden)renderReceiver()
      timer=setTimeout(fail,12000)
    }
    const playing=()=>{
      if(token!==serial)return
      streamLive=true
      clearTimeout(timer)
      if(playlist)playlistStatus(id)
      else status.textContent=stationName(id)+' · LIVE'
      refreshBadge()
      if(!picker.hidden)renderReceiver()
    }
    // The iOS PCM worker is emitted under assets/. Pass an absolute URL
    // for the original bundle path, relative to the document (including
    // GitHub Pages subpath or capacitor://localhost), not the Worker.
    const url=playlist?playlist.map(track=>new URL(track.url,document.baseURI).href):stationURL(id)
    if(!url)return fail()
    if(ios){
      if(!gain)return fail()
      pcm=new AbortController()
      waiting()
      streamStats.underruns=0
      // Pre-roll just the first second while iOS decides whether the
      // context can run. Don't keep an idle connection behind a lock.
      if(context.state!=='running'){
        primed=true
        primeTimer=setTimeout(()=>{
          if(token!==serial||context.state==='running')return
          stop()
          status.textContent=stations[id].label+' · Ready'
          refreshBadge()
        },8000)
      }
      let heard=false
      ready=()=>{
        if(heard||token!==serial||context.state!=='running'||!streamStats.until)return
        clearTimeout(primeTimer)
        heard=true
        playing()
      }
      playMp3(url,radio.ctx,gain,pcm.signal,()=>{
        if(token!==serial)return
        if(!heard)ready()
        clearTimeout(timer)
        timer=setTimeout(fail,12000)
      },streamStats,playlist?(index,source)=>{
        if(url[index]===source)showPlaylistTrack(id,index,token)
      }:undefined).catch(fail)
      return
    }
    // Desktop EOF advances only the chosen finite archive. Existing live
    // broadcasts still treat EOF as failure. Reuse the same element, source
    // node and gain; attempt numbers reject late promises from old files.
    let attempt=0
    function open(index=0){
      if(token!==serial||current!==id||!musicOn())return
      const slot=++attempt
      const valid=()=>token===serial&&slot===attempt&&current===id&&musicOn()
      retryAudio=null
      playlistTrack=null
      audio.onplaying=()=>{
        if(!valid())return
        if(playlist)showPlaylistTrack(id,index,token)
        playing()
      }
      audio.onerror=()=>{if(valid())fail()}
      audio.onended=()=>{
        if(!valid())return
        if(!playlist)return fail()
        if(audio.ended)open((index+1)%playlist.length)
      }
      audio.onwaiting=()=>{if(valid())waiting()}
      audio.src=playlist?url[index]:url
      function playElement(){
        if(!valid())return
        // Re-arm the same watchdog and error handling on a gesture retry.
        // Only a browser autoplay denial should wait for another gesture.
        waiting()
        audio.play().catch(e=>{
          if(!valid())return
          if(e.name!=='NotAllowedError')return fail()
          clearTimeout(timer)
          retryAudio=playElement
          status.textContent='Tap to start radio'
          refreshBadge()
          if(!picker.hidden)renderReceiver()
        })
      }
      playElement()
    }
    open()
  }
  function resumed(){
    if(unloaded||context?.state!=='running'||document.hidden||blurred)return
    if(current)ready?.()
    else if(phase)update(phase)
  }
  function wake(event){
    if(unloaded||!event.isTrusted||event.repeat||document.hidden||blurred)return
    if(radio.ctx?.state!=='running')radio.unlock(!!saved.station&&musicOn(),true)
    const resume=retryAudio
    if(resume){
      retryAudio=null
      resume()
    }
  }
  for(const name of ['click','touchend','pointerdown','pointerup','keydown'])window.addEventListener(name,wake,{capture:true,passive:true})
  window.addEventListener('online',()=>{
    failed=''
    sync()
  })
  window.addEventListener('offline',()=>sync())
  function update(nextPhase){
    if(nextPhase==='menu'&&phase!=='menu')failed=''
    if(phase!==nextPhase)setPicker(false)
    phase=nextPhase
    if(!canReact())meter.release()
    const id=saved.station,enabled=musicOn()
    audibleFader=faderOn()
    const fallback=offlineStation(id,failed)
    if(phase!=='settings'&&phase!=='pause')preview=false
    const keep=saved.backgroundMusic===true
    background.setAttribute('aria-pressed',String(keep))
    remember?.setAttribute('aria-pressed',String(preset.remembering()))
    hint.hidden=!keep
    const away=document.hidden||blurred
    const inBackground=away&&allowedInBackground()
    const canPlay=!unloaded&&(!away||inBackground)
    radio.setPageSound(canPlay,!unloaded&&!away)
    const wantsRadio=enabled&&id&&!fallback&&canPlay
    const listening=phase==='menu'||phase==='drive'||phase==='garage'||phase==='events'||preview||keepPlaying
    let play=wantsRadio&&listening
    if(ios&&play&&!current){
      // A returning app or an already authorized context can play immediately.
      // A gesture is only needed if the browser actually suspends audio.
      radio.unlock(true)
      if(context!==radio.ctx){
        context?.removeEventListener('statechange',resumed)
        context=radio.ctx
        context?.addEventListener('statechange',resumed)
      }
      if(primed&&context?.state!=='running')play=false
    }
    if(current&&(!play||current!==id))stop()
    if(play&&!current)start(id)
    if(id&&!play)status.textContent=stations[id].label+' · '+(!enabled?'Muted':fallback?'Unavailable · Playing Classic offline':'Ready')
    for(const group of [panel,rideStations]){
      for(const button of group.children){
        const selected=button.dataset.track?!id&&button.dataset.track===saved.track:button.dataset.id===id
        button.setAttribute('aria-pressed',String(selected))
      }
    }
    gesture.hidden=saved.hideRadioGesture===true
    if(phase!=='drive'||gesture.hidden)interruptSwipe()
    if(phase!=='menu'&&(phase!=='drive'||gesture.hidden))setPicker(false)
    else if(!picker.hidden)renderReceiver()
    switchHint.setAttribute('aria-pressed',String(!gesture.hidden))
    refreshBadge()
    if(phase!=='drive'||!enabled||away||unloaded)hideCard()
    radio.setTrack(fallback?'classic':saved.track)
    const local=enabled&&(!id||fallback)
    radio.set(local,!away&&!saved.muted&&saved.effects)
    radio.setMenuMusic(local&&canPlay&&(phase==='menu'||phase==='garage'||phase==='events'||
      keep&&(phase==='pause'||phase==='settings'||inBackground)))
    backgroundClock(!!(inBackground&&local))
    if(local&&listening&&!away&&radio.ctx?.state!=='running')radio.unlock()
  }
  function select(id){
    radio.listen(false)
    preview=true
    failed=''
    preset.choose(id)
    // Tuning on the title screen is not a request to undo master mute or
    // restart disabled music. Explicit playback controls still own those.
    if(phase!=='menu'){
      saved.music=true
      saved.muted=false
    }
    save()
    sync()
    if(phase!=='menu'||musicOn())radio.unlock()
    if(phase==='drive')showStation(offlineStation(id,failed)?'':id)
  }
  const closeButton=picker.querySelector('[aria-label="Close radio stations"]')||picker.querySelector('button')
  function setPicker(open){
    if(open&&phase==='menu'&&!menuPicker&&!openTitleReceiver())return
    if(!open)popupClick.clear()
    picker.hidden=!open
    if(!open)restoreDriveReceiver()
    if(open){
      renderReceiver()
      const playing=rideStations.querySelector('[aria-pressed=true]')
      if(playing)rideStations.scrollTop=playing.offsetTop-rideStations.clientHeight*.3
    }
    gesture.setAttribute('aria-expanded',String(open&&!menuPicker))
    menuRadio.setAttribute('aria-expanded',String(open&&menuPicker))
  }
  function closePicker(){
    const opener=menuPicker?menuRadio:gesture
    setPicker(false)
    opener.focus({preventScroll:true})
  }
  menuRadio.onclick=()=>{
    if(phase!=='menu')return
    setPicker(true)
    if(menuPicker)closeButton.focus({preventScroll:true})
  }
  pickerOverlay.onclick=e=>{if(e.target===pickerOverlay)closePicker()}
  closeButton.onclick=closePicker
  window.addEventListener('keydown',e=>{
    if(picker.hidden)return
    if(e.code==='Escape'){
      e.preventDefault()
      e.stopImmediatePropagation()
      closePicker()
    }else if(menuPicker&&e.code==='Tab'){
      const controls=[...picker.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(el=>el.getClientRects().length)
      const first=controls[0],last=controls.at(-1),active=document.activeElement
      if(first&&(e.shiftKey&&(active===first||!picker.contains(active))||!e.shiftKey&&(active===last||!picker.contains(active)))){
        e.preventDefault()
        ;(e.shiftKey?last:first).focus({preventScroll:true})
      }
    }
  },true)
  for(const [track,label] of [['classic','Classic'],['afterglow','Afterglow']]){
    const button=document.createElement('button')
    button.dataset.track=track
    button.textContent=label
    button.onclick=()=>{
      saved.track=track
      closePicker()
      select('')
    }
    rideStations.append(button)
  }
  for(const [id,{label,tone,tracks}] of Object.entries(stations)){
    const button=document.createElement('button')
    button.dataset.id=id
    if(tracks){
      button.dataset.playlist=''
      button.setAttribute('aria-label',label+' · '+playlistKind(id)+' playlist')
      button.title=label+' · '+tracks.length+(localStation(id)?' original bundled tracks':' tracks from Free Music Archive')
    }
    button.style.setProperty('--tone',tone)
    button.textContent=label
    button.onclick=()=>select(id)
    panel.append(button)
    const choice=button.cloneNode(true)
    choice.onclick=()=>{
      closePicker()
      select(id)
    }
    rideStations.append(choice)
  }
  // Keep the list static while driving. Only the selected row and
  // receiver readout change when tuning, with no external cover requests.
  for(const choice of [...rideStations.children]){
    const station=stations[choice.dataset.id]
    const label=choice.textContent
    choice.replaceChildren()
    const n=document.createElement('em'),name=document.createElement('b'),style=document.createElement('small')
    n.innerHTML=stationArt(choice.dataset.id||choice.dataset.track)
    style.textContent=station?.tracks?playlistKind(choice.dataset.id)+' playlist':station?.genre??'Local soundtrack'
    name.textContent=label
    choice.style.setProperty('--tone',station?.tone||'#ffc786')
    choice.append(n,name,style)
    if(!station)rideStations.append(choice)
  }
  document.getElementById('prevFM').onclick=()=>step(-1)
  document.getElementById('nextFM').onclick=()=>step(1)
  toggleButton.onclick=()=>toggle()
  function step(direction=1){
    select(ids[(ids.indexOf(saved.station)+direction+ids.length)%ids.length])
  }
  function toggle(){
    saved.music=!saved.music||saved.muted
    if(saved.music)saved.muted=false
    save()
    sync()
    radio.unlock()
    notify(saved.music?stations[saved.station]?.label||saved.track:'Music off',1500)
  }
  let swipe,swipeWide,swipeType,swipeOwner,suppressClick=false
  const hintSwipe=dir=>{
    if(!swipeOwner)return
    if(dir){
      if(swipeOwner.dataset.swipe!==dir)swipeOwner.dataset.swipe=dir
    }else if(swipeOwner.dataset.swipe)delete swipeOwner.dataset.swipe
  }
  // A station change belongs to one uninterrupted use of the driving HUD.
  // Pause + resume can finish before the browser delivers this finger's up.
  function interruptSwipe(){
    const id=swipe?.contact?.id
    if(id==null)return
    swipe.cancel(id)
    suppressClick=true
    hintSwipe(null)
    if(swipeOwner?.hasPointerCapture(id))swipeOwner.releasePointerCapture(id)
    swipeOwner=null
  }
  // A new native primary touch proves the prior touch group ended even
  // if the HUD missed pointerup/cancel/lostpointercapture. Cancel only a
  // touch-owned gesture, before the next target can start its own swipe.
  // A secondary finger (or an independent mouse/pen owner) is not evidence
  // of an abandoned touch.
  window.addEventListener('pointerdown',e=>{
    if(swipe?.contact&&swipeType==='touch'&&e.pointerType==='touch'&&e.isPrimary===true)interruptSwipe()
  },true)
  window.addEventListener('orientationchange',interruptSwipe)
  window.screen.orientation?.addEventListener('change',interruptSwipe)
  const wide=()=>window.innerWidth>window.innerHeight
  const checkAspect=()=>{if(swipe?.contact&&wide()!==swipeWide)interruptSwipe()}
  window.addEventListener('resize',checkAspect)
  const canTune=button=>phase==='drive'&&!gesture.hidden&&!button.hidden&&!unloaded&&!blurred&&!document.hidden
  function bindGesture(button){
    button.onpointerdown=e=>{
      if(!canTune(button)||e.button!==0||swipe?.contact)return
      swipeWide=wide()
      swipeType=e.pointerType
      swipeOwner=button
      swipe=new RadioSwipe(button.clientWidth)
      swipe.begin(e.pointerId,e.clientX,e.clientY)
      suppressClick=false
      try{button.setPointerCapture(e.pointerId)}catch{}
    }
    button.onpointermove=e=>{
      if(swipeOwner===button&&swipe?.contact?.id===e.pointerId)hintSwipe(swipe.move(e.pointerId,e.clientX,e.clientY))
    }
    button.onpointercancel=button.onlostpointercapture=e=>{
      if(swipeOwner===button&&swipe?.cancel(e.pointerId)){
        suppressClick=true
        hintSwipe(null)
        swipeOwner=null
      }
    }
    button.onpointerup=e=>{
      // A native release can precede the coalesced window resize event.
      checkAspect()
      if(swipeOwner!==button)return
      const action=swipe?.end(e.pointerId,e.clientX,e.clientY)
      if(!action)return
      hintSwipe(null)
      swipeOwner=null
      // Some mobile contacts have no compatibility click. Handle a real
      // touch tap here; any following pointer click is just a duplicate.
      const touch=e.pointerType==='touch'||e.pointerType==='pen'
      suppressClick=touch||action.type!=='tap'
      if(action.type==='step')step(action.direction)
      else if(action.type==='tap'&&touch&&button.contains(document.elementFromPoint(e.clientX,e.clientY))){
        if(picker.hidden)popupClick.arm(e)
        setPicker(picker.hidden)
      }
    }
    button.onclick=e=>{
      if(!canTune(button)||suppressClick&&e.detail)return
      setPicker(picker.hidden)
    }
  }
  bindGesture(gesture)
  const radioHUD=gesture.closest('#hud')
  radioHUD?.addEventListener('hudcontroladded',({detail})=>{if(detail.action==='radioGesture')bindGesture(detail.button)})
  radioHUD?.addEventListener('hudcontrolremoved',({detail})=>{if(swipeOwner===detail.button)interruptSwipe()})
  window.addEventListener('pointerup',e=>{
    if(swipe?.contact?.id===e.pointerId&&swipeOwner&&!swipeOwner.contains(e.target))interruptSwipe()
  },true)
  window.addEventListener('pointercancel',e=>{if(swipe?.contact?.id===e.pointerId)interruptSwipe()},true)
  if(remember)remember.onclick=()=>{
    preset.toggleMemory()
    save()
    sync()
  }
  const nightStations=new Set(['ebsm','horrorsynth','darksynth','datawave','rekt','rektify','rektory','flux-techno'])
  function toggleCircuit(){
    const active=(circuit||rideCircuit).getAttribute('aria-pressed')!=='true'
    for(const toggle of [circuit,rideCircuit])toggle?.setAttribute('aria-pressed',String(active))
    for(const group of [panel,rideStations]){
      for(const button of group.children)button.hidden=active&&!nightStations.has(button.dataset.id)
      group.scrollTop=0
    }
  }
  if(circuit)circuit.onclick=toggleCircuit
  if(rideCircuit)rideCircuit.onclick=toggleCircuit
  background.onclick=()=>{
    saved.backgroundMusic=saved.backgroundMusic!==true
    save()
    sync()
  }
  switchHint.onclick=()=>{
    saved.hideRadioGesture=!saved.hideRadioGesture
    save()
    sync()
  }
  function diagnostics(){
    if(!current)return null
    if(ios)return {level:gain?.gain.value,aheadMs:Math.round(Math.max(0,streamStats.until-radio.ctx.currentTime)*1000),underruns:streamStats.underruns}
    return {level:gain?.gain.value,aheadMs:audio.buffered.length?Math.round(Math.max(0,audio.buffered.end(audio.buffered.length-1)-audio.currentTime)*1000):0}
  }
  function visibility(nextPhase,leaving=false,blur=false){
    // Focus and pending statechange/stream callbacks can precede pageshow.
    // Only restoration of the actual cached page can undo pagehide.
    if(leaving)unloaded=true
    blurred=blur
    if(unloaded||blur||document.hidden){meter.release();interruptSwipe();hideCard();if(menuPicker)setPicker(false)}
    if(!unloaded&&(!document.hidden&&!blurred||allowedInBackground())){
      update(nextPhase)
      return
    }
    radio.setPageSound(false,false)
    backgroundClock(false)
    stop()
  }
  function close(){
    setPicker(false)
    unloaded=true
    meter.release()
    hideCard()
    backgroundClock(false)
    stop()
    context?.removeEventListener('statechange',resumed)
    context=null
    try{gain?.disconnect()}finally{gain=null;radio.close()}
  }
  return {update,stop,visibility,close,reactive,spectrum,chooseLocal:()=>preset.choose(''),orbital:preset.orbital,restore(){unloaded=false},volume,step,diagnostics,
    get pickerOpen(){return !picker.hidden},preview:()=>{preview=true}}
}
