import './tuner.css'
import {stationArt} from './station-art.js'
import {musicLevel} from './audio.js'
import {playMp3} from './radio-mp3.js'

const stations={
  chillsynth:'Chillsynth',plaza:'Nightwave Plaza',chillhop:'Chillhop',
  nightride:'Synthwave',datawave:'Datawave',spacesynth:'Spacesynth',
  'd-notive':'d.notive',darksynth:'Darksynth',horrorsynth:'Horrorsynth',
  ebsm:'EBSM',rekt:'REKT',rektify:'Rektify',rektory:'Rektory'
}
const genres=['Chillwave','Vaporwave','Lo-fi beats','Outrun','Electronica','Cosmic disco','Synth pop','Dark electro','Horror wave','Industrial','Underground','Bass','Electronic']
const tones=['#63ffeb','#f593dd','#ffa28c','#ff69a7','#9ba5ff','#74ceff','#fb9afa','#db82ff','#ff737a','#ffa875','#91c8ff','#b1ee84','#d0b1ff']
const external={
  plaza:{name:'Nightwave Plaza',url:'https://radio.plaza.one/mp3'},
  chillhop:{name:'FluxFM',url:'https://streams.fluxfm.de/Chillhop/mp3-128/streams.fluxfm.de/'}
}
const ids=['',...Object.keys(stations)]
const stationName=id=>id==='plaza'?stations[id]:(external[id]?.name||'Nightride FM')+' · '+stations[id]

export function installStreams({saved,radio,save,sync,notify}){
  // A station toggle only silences this visit. Explicit master mute and
  // a zero Music fader still take priority on the next launch.
  saved.station='chillsynth'
  saved.music=true
  const panel=document.getElementById('stations')
  const key=document.getElementById('tune')
  const gesture=document.getElementById('radioGesture')
  const picker=document.getElementById('radioPicker')
  const rideStations=document.getElementById('rideStations')
  const switchHint=document.getElementById('radioGestureSetting')
  const badgeToggle=document.getElementById('radioStationName')
  const background=document.getElementById('backgroundMusic')
  const hint=document.getElementById('backgroundHint')
  let backgroundBeat=null,unloaded=false,blurred=false
  const allowedInBackground=()=>!unloaded&&saved.backgroundMusic===true&&saved.music&&!saved.muted&&saved.levels.music>0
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
  const card=document.getElementById('radioCard')
  const status=document.getElementById('radioStatus')
  const audio=new Audio()
  audio.preload='none'
  audio.crossOrigin='anonymous'
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  const streamStats={until:0,underruns:0}
  let pcm,context,primed=false,primeTimer,ready
  let current='',preview=false,gain,serial=0,timer,blocked=false
  let phase,cardTimer,metadata,maxCardTime,failed='',keepPlaying=false
  const identity=document.getElementById('radioIdentity')
  const toggleButton=document.getElementById('toggleFM')
  let trackLabel='',trackStation='',trackAt=0
  let lastBadge=''
  function refreshBadge(){
    const desktop=document.documentElement.classList.contains('desktop')
    const visible=(saved.stationLabel??desktop)&&!saved.hideRadioGesture
    gesture.classList.toggle('withStation',visible)
    badgeToggle.setAttribute('aria-pressed',String(visible))
    if(!visible)return
    const id=saved.station,offline=!!id&&(failed===id||navigator.onLine===false)
    const source=offline?'classic':id||saved.track
    if(source!==lastBadge){
      lastBadge=source
      badge.firstElementChild.innerHTML=stationArt(source)
      badge.querySelector('strong').textContent=stations[source]??(source==='classic'?'Classic':'Afterglow')
      badge.style.setProperty('--tone',tones[ids.indexOf(source)-1]||'#ffc786')
    }
    const label=!saved.music||saved.muted?'MUTED':offline?'OFFLINE':!id?'LOCAL':status.textContent.endsWith('LIVE')?'ON AIR':'TUNING'
    if(badge.querySelector('small').textContent!==label)badge.querySelector('small').textContent=label
  }
  document.getElementById('hud').addEventListener('hudmode',refreshBadge)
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
  function renderReceiver(){
    const id=saved.station,playing=saved.music&&!saved.muted
    const ix=ids.indexOf(id)-1
    const offline=!!id&&(failed===id||navigator.onLine===false)
    const active=!!id&&!offline
    const name=active?stations[id]:offline||saved.track==='classic'?'Classic':'Afterglow'
    picker.style.setProperty('--fm',active?tones[ix]:'#ffc786')
    identity.firstElementChild.textContent=!playing?'MUTED':!active?offline?'OFFLINE · ORIGINAL':'LOCAL SOUNDTRACK':
      status.textContent.endsWith('LIVE')?'ON AIR · '+(external[id]?.name||'Nightride FM'):'TUNING'
    identity.children[1].textContent=name
    identity.lastElementChild.textContent=active?
      (trackStation===id&&performance.now()-trackAt<110000?trackLabel:genres[ix]):'Highway Afterglow'
    toggleButton.textContent=playing?'Mute music':'Play music'
  }
  function stop(){
    if(!current)return
    clearTimeout(timer)
    clearTimeout(primeTimer)
    ready=null
    serial++
    blocked=false
    current=''
    pcm?.abort()
    pcm=null
    audio.onplaying=audio.onerror=audio.onwaiting=audio.onended=null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  function volume(){
    const level=musicLevel(saved.levels.music,true)
    audio.muted=level===0
    if(gain){
      const t=radio.ctx.currentTime
      if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(t)
      else gain.gain.cancelScheduledValues(t)
      gain.gain.setTargetAtTime(level,t,.024)
    }else audio.volume=Math.min(1,level)
  }
  function showStation(id){
    metadata?.close()
    clearTimeout(cardTimer)
    card.firstElementChild.textContent=id?stationName(id):'Highway Afterglow'
    card.lastElementChild.textContent=id?'Live radio':failed||navigator.onLine===false&&saved.station||saved.track==='classic'?'Original Highway theme':'Afterglow'
    card.hidden=false
    const hideCard=()=>{
      card.hidden=true
      metadata?.close()
      metadata=null
    }
    cardTimer=setTimeout(hideCard,3000)
    maxCardTime=performance.now()+4500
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
    if(!id||external[id]||!window.EventSource)return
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
    keepPlaying=true
    current=id
    const token=++serial
    if(!ios)radio.unlock(true)
    if(!gain&&radio.ctx){
      gain=radio.ctx.createGain()
      gain.gain.value=0
      gain.connect(radio.g?.output??radio.ctx.destination)
      if(!ios)radio.ctx.createMediaElementSource(audio).connect(gain)
      audio.volume=1
    }
    volume()
    const fail=()=>{
      if(token!==serial)return
      stop()
      failed=id
      sync()
      if(phase==='drive')showStation('')
      notify('Radio unavailable · Classic soundtrack',2400)
    }
    const waiting=()=>{
      clearTimeout(timer)
      status.textContent=stations[id]+' · Connecting…'
      refreshBadge()
      timer=setTimeout(fail,12000)
    }
    const playing=()=>{
      clearTimeout(timer)
      status.textContent=stationName(id)+' · LIVE'
      refreshBadge()
      if(!picker.hidden)renderReceiver()
    }
    const url=external[id]?.url||'https://stream.nightride.fm/'+id+'.mp3'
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
          status.textContent=stations[id]+' · Ready'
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
      },streamStats).catch(fail)
      return
    }
    audio.onplaying=playing
    audio.onerror=audio.onended=fail
    audio.onwaiting=waiting
    audio.src=url
    waiting()
    audio.play().catch(e=>{
      if(token!==serial)return
      if(e.name!=='NotAllowedError')return fail()
      clearTimeout(timer)
      blocked=true
      status.textContent='Tap to start radio'
      refreshBadge()
    })
  }
  function resumed(){
    if(context?.state!=='running'||document.hidden)return
    if(current)ready?.()
    else if(phase)update(phase)
  }
  function wake(event){
    if(!event.isTrusted||event.repeat||document.hidden)return
    if(radio.ctx?.state!=='running')radio.unlock(!!saved.station&&saved.music&&!saved.muted)
    if(blocked){
      const token=serial
      blocked=false
      audio.play().catch(()=>{if(current&&token===serial)blocked=true})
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
    phase=nextPhase
    const id=saved.station,enabled=saved.music&&!saved.muted
    const fallback=!!id&&(failed===id||navigator.onLine===false)
    if(phase!=='settings'&&phase!=='pause')preview=false
    const keep=saved.backgroundMusic===true
    background.setAttribute('aria-pressed',String(keep))
    hint.hidden=!keep
    const away=document.hidden||blurred
    const inBackground=away&&allowedInBackground()
    const canPlay=!unloaded&&(!away||inBackground)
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
    if(!play||current!==id)stop()
    if(play&&!current)start(id)
    if(id&&!play)status.textContent=stations[id]+' · '+(!enabled?'Muted':fallback?'Unavailable · Playing Classic offline':'Ready')
    for(const group of [panel,rideStations]){
      for(const button of group.children){
        const selected=button.dataset.track?!id&&button.dataset.track===saved.track:button.dataset.id===id
        button.setAttribute('aria-pressed',String(selected))
      }
    }
    key.setAttribute('aria-pressed',String(enabled))
    key.setAttribute('aria-label',(enabled?'Mute':'Play')+' music · '+(stations[id]||saved.track))
    gesture.hidden=saved.hideRadioGesture===true
    if(phase!=='drive'||gesture.hidden)setPicker(false)
    else if(!picker.hidden)renderReceiver()
    switchHint.setAttribute('aria-pressed',String(!gesture.hidden))
    refreshBadge()
    if(phase!=='drive'||!enabled){
      card.hidden=true
      metadata?.close()
      metadata=null
    }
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
    saved.station=id
    saved.music=true
    saved.muted=false
    save()
    sync()
    radio.unlock()
    if(phase==='drive')showStation(navigator.onLine===false?'':id)
  }
  function setPicker(open){
    picker.hidden=!open
    if(open){
      renderReceiver()
      const playing=rideStations.querySelector('[aria-pressed=true]')
      if(playing)rideStations.scrollTop=playing.offsetTop-rideStations.clientHeight*.3
    }
    gesture.setAttribute('aria-expanded',String(open))
  }
  picker.querySelector('button').onclick=()=>setPicker(false)
  window.addEventListener('keydown',e=>{
    if(e.code!=='Escape'||picker.hidden)return
    e.stopImmediatePropagation()
    setPicker(false)
    gesture.focus()
  },true)
  for(const [track,label] of [['classic','Classic'],['afterglow','Afterglow']]){
    const button=document.createElement('button')
    button.dataset.track=track
    button.textContent=label
    button.onclick=()=>{
      saved.track=track
      setPicker(false)
      select('')
    }
    rideStations.append(button)
  }
  for(const [id,label] of Object.entries(stations)){
    const button=document.createElement('button')
    button.dataset.id=id
    button.style.setProperty('--tone',tones[ids.indexOf(id)-1])
    button.textContent=label
    button.onclick=()=>select(id)
    panel.append(button)
    const choice=button.cloneNode(true)
    choice.onclick=()=>{
      setPicker(false)
      select(id)
    }
    rideStations.append(choice)
  }
  // Keep the list static while driving. Only the selected row and
  // receiver readout change when tuning, with no external cover requests.
  for(const choice of [...rideStations.children]){
    const i=ids.indexOf(choice.dataset.id)-1
    const label=choice.textContent
    choice.replaceChildren()
    const n=document.createElement('em'),name=document.createElement('b'),style=document.createElement('small')
    n.innerHTML=stationArt(choice.dataset.id||choice.dataset.track)
    style.textContent=i<0?'Local soundtrack':genres[i]
    name.textContent=label
    choice.style.setProperty('--tone',tones[i]||'#ffc786')
    choice.append(n,name,style)
    if(i<0)rideStations.append(choice)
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
    notify(saved.music?stations[saved.station]||saved.track:'Music off',1500)
  }
  for(const button of [key,gesture]){
    let press,swiped=false
    button.onpointerdown=e=>{
      if(e.button!==0||press)return
      press={id:e.pointerId,x:e.clientX,y:e.clientY}
      swiped=false
      button.setPointerCapture(e.pointerId)
    }
    button.onpointercancel=()=>{press=null}
    button.onpointerup=e=>{
      if(press?.id!==e.pointerId)return
      const dx=e.clientX-press.x,dy=e.clientY-press.y
      press=null
      swiped=Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy)*1.25
      if(swiped)step(dx<0?1:-1)
    }
    button.onclick=e=>{
      if(swiped&&e.detail){swiped=false;return}
      if(button===gesture)setPicker(picker.hidden)
      else toggle()
    }
  }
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
    unloaded=leaving
    blurred=blur
    if(!leaving&&(!document.hidden&&!blurred||allowedInBackground())){
      update(nextPhase)
      return
    }
    backgroundClock(false)
    stop()
    radio.suspend()
  }
  return {update,stop,visibility,volume,step,diagnostics,preview:()=>{preview=true}}
}
