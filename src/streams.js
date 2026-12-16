const stations={nightride:'Synthwave',chillsynth:'Chillsynth',darksynth:'Darksynth'}
const ids=['',...Object.keys(stations)]

export function installStreams({saved,radio,save,sync,notify}){
  if(!ids.includes(saved.station))saved.station=''
  const panel=document.getElementById('stations')
  const key=document.getElementById('tune')
  const gesture=document.getElementById('radioGesture')
  const switchHint=document.getElementById('radioGestureSetting')
  const card=document.getElementById('radioCard')
  const status=document.getElementById('radioStatus')
  const audio=new Audio()
  audio.preload='none'
  audio.crossOrigin='anonymous'
  let current='',preview=false,gain,serial=0,timer,blocked=false
  let phase,cardTimer,metadata,maxCardTime
  function stop(){
    if(!current)return
    clearTimeout(timer)
    serial++
    blocked=false
    current=''
    audio.onplaying=audio.onerror=audio.onwaiting=audio.onended=null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  function volume(){
    const level=saved.levels.music/100
    audio.muted=level===0
    if(gain){
      gain.gain.cancelScheduledValues(radio.ctx.currentTime)
      gain.gain.setTargetAtTime(level*.32,radio.ctx.currentTime,.025)
    }else audio.volume=level*.32
  }
  function showStation(id){
    metadata?.close()
    clearTimeout(cardTimer)
    card.firstElementChild.textContent=id?'Nightride FM · '+stations[id]:'Highway Afterglow'
    card.lastElementChild.textContent=id?'Live radio':saved.track==='classic'?'Original Highway theme':'Afterglow'
    card.hidden=false
    const hideCard=()=>{
      card.hidden=true
      metadata?.close()
      metadata=null
    }
    cardTimer=setTimeout(hideCard,3000)
    maxCardTime=performance.now()+4500
    if(!id||!window.EventSource)return
    // The provider sends current tracks on connection. Close as soon as ours arrives.
    const feed=metadata=new EventSource('https://nightride.fm/meta')
    feed.onerror=()=>feed.close()
    feed.onmessage=e=>{
      if(feed!==metadata)return
      let track
      try{track=JSON.parse(e.data).find(item=>item.station===id&&item.title)}catch{return}
      if(!track)return
      feed.close()
      card.lastElementChild.textContent=[track.artist,track.title].filter(Boolean).join(' · ')
      clearTimeout(cardTimer)
      cardTimer=setTimeout(hideCard,Math.max(0,Math.min(3000,maxCardTime-performance.now())))
    }
  }
  function start(id){
    current=id
    const token=++serial
    radio.unlock(true)
    if(!gain&&radio.ctx){
      const source=radio.ctx.createMediaElementSource(audio)
      gain=radio.ctx.createGain()
      gain.gain.value=0
      source.connect(gain).connect(radio.ctx.destination)
      audio.volume=1
    }
    volume()
    const fail=()=>{
      if(token!==serial)return
      stop()
      saved.station=''
      save()
      sync()
      if(phase==='drive')showStation('')
      status.textContent='Station offline · Local soundtrack restored'
      notify('Radio offline · Local soundtrack',2400)
    }
    const waiting=()=>{
      clearTimeout(timer)
      status.textContent=stations[id]+' · Connecting…'
      timer=setTimeout(fail,12000)
    }
    audio.onplaying=()=>{
      clearTimeout(timer)
      status.textContent='Nightride FM · '+stations[id]+' · LIVE'
    }
    audio.onerror=audio.onended=fail
    audio.onwaiting=waiting
    audio.src='https://stream.nightride.fm/'+id+'.mp3'
    waiting()
    audio.play().catch(e=>{
      if(token!==serial)return
      if(e.name!=='NotAllowedError')return fail()
      clearTimeout(timer)
      blocked=true
      status.textContent='Tap to start radio'
      notify('Tap to start radio',2500)
    })
  }
  function retry(){
    if(!blocked||document.hidden)return
    stop()
    start(saved.station)
  }
  window.addEventListener('click',retry,true)
  window.addEventListener('touchend',retry,{capture:true,passive:true})
  function update(nextPhase){
    phase=nextPhase
    const id=saved.station,enabled=saved.music&&!saved.muted
    if(phase!=='settings'&&phase!=='pause')preview=false
    const play=enabled&&id&&!document.hidden&&(phase==='drive'||preview||phase==='pause'&&current===id)
    if(!play||current!==id)stop()
    if(play&&!current)start(id)
    if(id&&!play)status.textContent=stations[id]+' · '+(enabled?'Ready':'Muted')
    for(const button of panel.children)button.setAttribute('aria-pressed',String(button.dataset.id===id))
    key.setAttribute('aria-pressed',String(enabled))
    key.setAttribute('aria-label',(enabled?'Mute':'Play')+' music · '+(stations[id]||saved.track))
    gesture.hidden=saved.hideRadioGesture===true
    switchHint.setAttribute('aria-pressed',String(!gesture.hidden))
    if(phase!=='drive'||!enabled){
      card.hidden=true
      metadata?.close()
      metadata=null
    }
    radio.set(enabled&&!id,!saved.muted&&saved.effects)
  }
  function select(id){
    radio.listen(false)
    preview=true
    saved.station=id
    saved.music=true
    saved.muted=false
    save()
    sync()
    radio.unlock()
    if(phase==='drive')showStation(id)
  }
  for(const [id,label] of Object.entries(stations)){
    const button=document.createElement('button')
    button.dataset.id=id
    button.textContent=label
    button.onclick=()=>select(id)
    panel.append(button)
  }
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
      if(button===gesture)step()
      else toggle()
    }
  }
  switchHint.onclick=()=>{
    saved.hideRadioGesture=!saved.hideRadioGesture
    save()
    sync()
  }
  return {update,stop,volume,step,preview:()=>{preview=true}}
}
