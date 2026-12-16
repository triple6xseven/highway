const stations={nightride:'Synthwave',chillsynth:'Chillsynth',darksynth:'Darksynth'}
const ids=['',...Object.keys(stations)]

export function installStreams({saved,radio,save,sync,notify}){
  if(!ids.includes(saved.station))saved.station=''
  const panel=document.getElementById('stations')
  const key=document.getElementById('tune')
  const status=document.getElementById('radioStatus')
  const audio=new Audio()
  audio.preload='none'
  audio.crossOrigin='anonymous'
  let current='',preview=false,gain,serial=0,timer,blocked=false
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
    if(gain)gain.gain.setTargetAtTime(level*.65,radio.ctx.currentTime,.025)
    else audio.volume=level*.65
  }
  function start(id){
    current=id
    const token=++serial
    radio.unlock(true)
    if(!gain&&radio.ctx){
      const source=radio.ctx.createMediaElementSource(audio)
      gain=radio.ctx.createGain()
      source.connect(gain).connect(radio.ctx.destination)
    }
    volume()
    const fail=()=>{
      if(token!==serial)return
      stop()
      saved.station=''
      save()
      sync()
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
  function update(phase){
    const id=saved.station,enabled=saved.music&&!saved.muted
    if(phase!=='settings'&&phase!=='pause')preview=false
    const play=enabled&&id&&!document.hidden&&(phase==='drive'||preview)
    if(!play||current!==id)stop()
    if(play&&!current)start(id)
    if(id&&!play)status.textContent=stations[id]+' · '+(enabled?'Ready':'Muted')
    for(const button of panel.children)button.setAttribute('aria-pressed',String(button.dataset.id===id))
    key.setAttribute('aria-pressed',String(enabled))
    key.setAttribute('aria-label',(enabled?'Mute':'Play')+' music · '+(stations[id]||saved.track))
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
    notify(stations[id]||saved.track,1500)
  }
  for(const [id,label] of Object.entries(stations)){
    const button=document.createElement('button')
    button.dataset.id=id
    button.textContent=label
    button.onclick=()=>select(id)
    panel.append(button)
  }
  let touch,swiped=false
  key.onpointerdown=e=>{
    touch=e.clientX
    swiped=false
    key.setPointerCapture(e.pointerId)
  }
  key.onpointercancel=()=>{touch=undefined}
  key.onpointerup=e=>{
    const dx=e.clientX-touch
    touch=undefined
    if(!(Math.abs(dx)>20))return
    swiped=true
    select(ids[(ids.indexOf(saved.station)+(dx<0?1:-1)+ids.length)%ids.length])
  }
  key.onclick=e=>{
    if(swiped&&e.detail){swiped=false;return}
    saved.music=!saved.music||saved.muted
    if(saved.music)saved.muted=false
    save()
    sync()
    radio.unlock()
    notify(saved.music?stations[saved.station]||saved.track:'Music off',1500)
  }
  return {update,stop,volume,preview:()=>{preview=true}}
}
