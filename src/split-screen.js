import {makeWorld} from './world.js'
import {passes,passIndex,selectPass} from './touge-track.js'
import {Pacer} from './graphics.js'
import {Radio} from './audio.js'
import {restartLocalPass,SplitGame,localModes} from './split-game.js'
import {roadPair} from './road-pair.js'
import {createSeat,localTime} from './split-view.js'
import {splitInput} from './split-input.js'
import './split.css'

const modes=Object.keys(localModes)
const wrap=(n,len)=>(n+len)%len

// Only opened on desktop. Secondary WebGL resources and audio are owned
// by this dialog. The main canvas and live station survive the round.
export function openSplit({world,saved,device,keys,save,station,exit,arm,armed}){
  const prefs=saved.split,previousPass=passIndex,dialog=document.createElement('dialog')
  dialog.id='twoUp'
  dialog.setAttribute('aria-label','Local split screen')
  dialog.innerHTML=`
    <div class="duoSide"></div><div class="duoSide"><canvas></canvas><canvas hidden></canvas></div>
    <div class="duoSeam"></div>
    <button id="duoBack" aria-label="Exit split screen">‹ &nbsp; Back</button>
    <div class="duoTitle">Two <em>drivers</em></div>
    <div class="duoRoute">
      <button id="duoEvent">Local event</button>
      <button id="duoPads" type="button">Two pads</button>
      <span class="duoExplanation">Pick a Free Roam map for both cars.</span>
      <div role="group" aria-label="Shared road"></div>
      <label id="duoPass" hidden>Route <select aria-label="Downhill route"></select></label>
      <small></small>
      <button id="duoGo">Choose map <span>»</span></button>
    </div>
    <button id="duoPause" aria-label="Pause both players"><b>Ⅱ</b><span></span></button>
    <div id="duoLoading" role="status">Preparing both views…</div>
    <div id="duoBreak">
      <div><small>Split screen</small><h2>Paused</h2><p></p>
        <button id="duoResume">Resume</button>
        <button id="duoJoin0">P1 → P2</button><button id="duoJoin1">P2 → P1</button>
        <button id="duoRetry">Restart</button><button id="duoChange">Change cars</button>
        <button id="duoExit">Main menu</button>
      </div>
    </div>`
  const q=sel=>dialog.querySelector(sel)
  const event=q('#duoEvent')
  function competition(on){
    dialog.classList.toggle('events',on)
    event.textContent=on?'Free roam':'Local event'
    go.innerHTML=on?'Start event <span>»</span>':'Choose map <span>»</span>'
  }
  event.onclick=()=>competition(!dialog.classList.contains('events'))
  const sides=[...dialog.querySelectorAll('.duoSide')]
  const [canvas,dash]=['canvas','dash'].map(id=>document.getElementById(id))
  const [extra,overlay]=sides[1].querySelectorAll('canvas')
  const home=document.createComment('Main viewport')
  const loading=q('#duoLoading'),go=q('#duoGo'),route=q('.duoRoute>div'),pass=q('#duoPass select')
  const pause=q('#duoPause'),clock=pause.lastElementChild,back=q('#duoBack')
  const summary=q('#duoBreak'),status=q('#duoBreak p'),resume=q('#duoResume')
  const pacer=new Pacer(),effects=Radio.splitEffects(saved.levels,!saved.muted&&saved.effects)
  const worlds=[world],seats=[]
  const startup=new AbortController()
  let mode=Object.hasOwn(localModes,prefs.mode)?prefs.mode:'city'
  let phase='',race=null,now=0,last=0,painted=0,warm=0,seed=0,closing=false
  const pad=splitInput(saved,keys,action)
  let readyAt=0
  const fences=[]
  function clearFences(){
    for(const [gl,sync] of fences)if(!gl.isContextLost())gl.deleteSync(sync)
    fences.length=0
  }
  function show(next){
    clearFences()
    phase=dialog.dataset.phase=next
    last=painted=0
    pad.release()
  }
  function remember(){
    if(seats.length!==2)return
    prefs.drivers=seats.map(s=>s.profileOf())
    prefs.mode=mode
    prefs.course=+pass.value
    save()
  }
  function choose(id){
    mode=id
    for(const button of route.children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
    q('#duoPass').hidden=mode!=='downhill'
    q('.duoRoute small').textContent=localModes[id].hint
  }
  function setup(){
    silence()
    race=null
    show('setup')
    go.focus({preventScroll:true})
  }
  function silence(){
    if(race)seats.forEach((s,i)=>s.audio(race.games[i],0,false))
  }
  function stop(message,transfer=false){
    if(closing)return
    closing=true
    startup.abort()
    remember()
    silence()
    show('closed')
    if(!transfer)effects.close()
    window.removeEventListener('keydown',handleKey,true)
    window.removeEventListener('keyup',handleKey,true)
    window.removeEventListener('blur',suspend)
    document.removeEventListener('visibilitychange',hidden)
    extra.removeEventListener('webglcontextlost',fail)
    for(const g of race?.games??[])delete g.splitTags
    selectPass(previousPass)
    if(!transfer)worlds[1]?.dispose()
    dialog.close()
    home.replaceWith(canvas,dash)
    dash.hidden=true
    dialog.remove()
    world.viewport(null)
    exit(typeof message==='string'?message:null)
  }
  function fail(error){
    if(closing)return
    console.warn('Split screen unavailable',error)
    stop('Split screen stopped. Check your graphics settings.')
  }
  function start(retry=false){
    if(!['setup','pause','finish'].includes(phase))return
    if(phase==='setup'&&!dialog.classList.contains('events')){
      stop(null,true)
      arm(roadPair({dialog,worlds,seats,keys,saved,effects,station,save}))
      return
    }
    remember()
    effects.resume()
    silence()
    if(!retry)seed=crypto.getRandomValues(new Uint32Array(1))[0]
    warm=mode==='city'?0:2
    loading.textContent='Getting the road ready…'
    show('warm')
  }
  function launch(){
    race=new SplitGame(mode,+pass.value,seats.map(s=>s.driver()),saved,seed)
    seats.forEach(s=>s.bind(race))
    race.sync(performance.now())
    // Draw the start while loading, including the remote paint and both
    // cockpits. Shader compilation costs neither player time on the clock.
    for(const s of seats)s.draw(race,now,0)
    // A draw call can return while the driver is still compiling either
    // scene. Poll non-blocking fences without running the race clock.
    readyAt=performance.now()+1500
    for(const w of worlds){
      const gl=w.renderer.getContext()
      const sync=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(sync){gl.flush();fences.push([gl,sync])}
    }
    warm=5
  }
  function suspend(info){
    if(phase!=='drive')return
    silence()
    show(race.done?'finish':'pause')
    const winner=race.winner
    q('#duoBreak h2').textContent=winner===null?'Paused':winner<0?'Draw':race.profiles[winner].nick+' wins'
    const city=mode==='city'
    const title=mode==='downhill'?passes[+pass.value][0]:race.rules.name
    q('#duoBreak small').textContent=title+'  /  Local'
    resume.hidden=race.done
    for(let i=0;i<2;i++){
      const b=q('#duoJoin'+i)
      b.hidden=!city
      b.textContent='P'+(i+1)+' → '+race.profiles[1-i].nick
    }
    status.textContent=race.done?race.games.map((g,i)=>'P'+(i+1)+'  '+(race.rules.seconds?
      g.score.toLocaleString('en-US')+' pts':race.finished[i]?localTime(race.finished[i]):'DNF')).join('   ·   '):
      typeof info==='string'?info:city?'Meet up behind the other driver.':'Both clocks are stopped.'
    q('#duoRetry').textContent=race.done?'Rematch':'Restart'
    const target=(race.done?q('#duoRetry'):resume)
    target.focus({preventScroll:true})
  }
  function play(){
    if(phase!=='pause')return
    effects.resume()
    show('drive')
    pause.focus({preventScroll:true})
  }
  function hidden(){if(document.hidden)suspend()}
  function cancel(){
    if(phase==='pause')play()
    else if(phase==='drive')suspend()
    else if(phase==='finish'||phase==='warm')setup()
    else if(armed&&phase==='setup'){competition(false);start()}
    else stop()
  }
  function handleKey(e){
    if(closing)return
    e.stopPropagation()
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const down=e.type==='keydown'
    if(e.code==='Escape'){
      e.preventDefault()
      if(down&&!e.repeat)cancel()
      return
    }
    if(phase==='drive'){
      if(pad.key(e)||e.code==='Enter'||e.code==='Space'||e.code==='Tab')e.preventDefault()
      return
    }
    if(!down||e.repeat)return
    if(e.target.matches('input,select')){
      if(e.code==='Enter'&&e.target.matches('input')){e.preventDefault();go.focus()}
      return
    }
    if(phase==='setup'){
      const id=keys.code(e.code)
      const cmd={KeyA:[0,-1],KeyD:[0,1],ArrowLeft:[1,-1],ArrowRight:[1,1]}[id]
      if(cmd){e.preventDefault();seats[cmd[0]].changeCar(cmd[1])}
      else if(e.code==='Enter'&&!e.target.matches('button')){e.preventDefault();start()}
    }
  }
  function action(i,key){
    if(phase==='setup'){
      if(key==='start'||key==='ok')start()
      else if(key==='back')cancel()
      else if(key==='car+'||key==='car-')seats[i].changeCar(key==='car+'?1:-1)
      else if(key==='up'||key==='down')seats[i].changePaint(key==='up'?1:-1)
      else if(!dialog.classList.contains('events')){
        if(key==='route+'||key==='route-')competition(true)
        else if(key==='left'||key==='right'){
          const s=sides[i].querySelector('.seatDevice select')
          s.selectedIndex=wrap(s.selectedIndex+(key==='right'?1:-1),s.options.length)
          s.onchange()
        }
      }
      else if(mode==='downhill'&&(key==='route+'||key==='route-'))pass.selectedIndex=wrap(pass.selectedIndex+(key==='route+'?1:-1),passes.length)
      else if(key==='left'||key==='right')choose(modes[wrap(modes.indexOf(mode)+(key==='left'?-1:1),modes.length)])
      return
    }
    if(phase==='pause'||phase==='finish'){
      if(key==='start'||key==='back')cancel()
      else if(key==='ok'&&summary.contains(document.activeElement))document.activeElement.click()
      else if(['up','down','right','left'].includes(key)){
        const list=[...summary.querySelectorAll('button:not([hidden])')]
        list[wrap(list.indexOf(document.activeElement)+(['left','up'].includes(key)?-1:1),list.length)].focus()
      }
      return
    }
    if(phase!=='drive')return
    if(key==='pause')suspend()
    if(key==='Camera')seats[i].camera()
    if(key==='Center view')seats[i].look.center()
    if(key==='Gas lock'){
      const input=pad.states[i]
      input.lock=!input.lock
      seats[i].announce(input.lock?'Gas lock on':'Gas lock off')
    }
    if(key==='Restart pass'&&!race.finished[i]&&restartLocalPass(race.games[i],i?1.9:-1.9,performance.now())){
      pad.states[i].lock=false
      seats[i].look.clear()
      seats[i].announce('Back at the start')
    }
    if(key==='Meet up'&&mode==='city')race.join(i)
    if(key==='Recover')race.recover(i)
    if(key==='Horn'){seats[i].horn();seats[1-i].announce('♪  '+race.profiles[i].nick)}
    if(key==='next'||key==='prev'){
      station(key==='next'?1:-1)
      const title=document.getElementById('radioStatus').textContent
      seats.forEach(s=>s.announce(title))
    }
  }
  function frame(t){
    if(closing||phase==='loading')return
    now=t
    const dt=last?Math.max(0,(t-last)/1000):0
    last=t
    const current=phase,states=pad.poll(t,race?.games,phase)
    if(phase!==current||closing)return
    if(phase==='setup'){
      if(!pacer.due(t,saved.graphics.saver?12:24))return
      seats.forEach((s,i)=>{s.showPad(pad.pads[i]);s.preview(t,Math.min(.1,(t-painted)/1000))})
      painted=t
      return
    }
    if(phase==='warm'){
      if(warm<2){
        if(worlds[warm].cityVisualStatus==='failed')return stop('City assets could not load. Reload the game to retry.')
        if(worlds[warm].warmCity(6))warm++
        return
      }
      if(warm<4){
        const i=warm-2
        if(worlds[i].warmCockpit(seats[i].view,saved.dashboard))warm++
        return
      }
      if(warm===4){launch();return}
      if(t<readyAt&&fences.some(([gl,sync])=>gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED))return
      show('drive')
      pause.focus({preventScroll:true})
      return
    }
    if(phase!=='drive')return
    if(!race.advance(dt,states,t)){suspend('Both drivers paused after a long frame.');return}
    const cap=Math.min(worlds[0].target||Infinity,worlds[1].target||Infinity)
    const draw=pacer.due(t,Number.isFinite(cap)?cap:0)||race.done
    for(let i=0;i<2;i++){
      if(!states[i].rear)seats[i].look.stick(states[i].panX,states[i].panY,dt)
      seats[i].audio(race.games[i],dt,!race.finished[i])
      if(draw)seats[i].draw(race,t,Math.min(.1,(t-(painted||t))/1000))
    }
    if(draw){
      painted=t
      const value=mode==='city'?'Pause':Number.isFinite(race.endAt)?Math.max(0,Math.ceil((race.endAt-race.ticks)/120))+' s':localTime(Math.round(race.ticks*1000/120)).slice(0,-1)
      if(clock.textContent!==value)clock.textContent=value
    }
    if(race.done)suspend()
  }

  for(const id of modes){
    const button=document.createElement('button')
    button.type='button'
    button.textContent=localModes[id].name
    button.dataset.mode=id
    button.onclick=()=>choose(id)
    route.append(button)
  }
  for(const [name] of passes)pass.add(new Option(name,pass.length))
  pass.value=String(Number.isInteger(prefs.course)&&passes[prefs.course]?prefs.course:0)
  choose(mode)
  q('#duoPads').onclick=()=>{
    keys.twoPads()
    for(let i=0;i<2;i++)sides[i].querySelector('.seatDevice select').value='auto'
    q('.duoExplanation').textContent='Press a button on each gamepad to join.'
  }
  go.onclick=()=>start()
  back.onclick=cancel
  pause.onclick=suspend
  resume.onclick=play
  q('#duoChange').onclick=setup
  q('#duoRetry').onclick=()=>start(true)
  q('#duoExit').onclick=stop
  for(let i=0;i<2;i++)q('#duoJoin'+i).onclick=()=>{
    if(race.join(i))play()
    else status.textContent='No safe space. Move off the ramp or away from traffic.'
  }
  dialog.oncancel=e=>{e.preventDefault();cancel()}
  show('loading')
  document.body.append(dialog)
  canvas.before(home)
  sides[0].append(canvas,dash)
  dialog.showModal()
  world.viewport(sides[0])
  effects.resume()
  extra.addEventListener('webglcontextlost',fail)
  window.addEventListener('keydown',handleKey,true)
  window.addEventListener('keyup',handleKey,true)
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',hidden)
  makeWorld(extra,overlay,null,device,saved.graphics,saved.quality,startup.signal).then(other=>{
    if(closing){other.dispose();return}
    worlds.push(other)
    other.viewport(sides[1])
    other.cityCameraShake(saved.cityCameraShake!==false,saved.passCamera===true)
    other.setRange(saved.graphics.saver?'near':saved.drawDistance)
    other.weatherEffects(saved.rainFX)
    worlds.forEach((w,i)=>{
      const preset=i?prefs.drivers?.[i]:{nick:saved.nick,variant:saved.variant,view:saved.view,paint:armed?.variant===saved.variant?armed.paint:-1}
      seats.push(createSeat(i,sides[i],w,saved,keys,preset,effects.voices[i]))
    })
    q('.seatLabel input').title='Player 1 uses your profile and garage'
    if(armed)back.textContent='‹  Done'
    setup()
  }).catch(fail)
  return {stop,suspendAudio:effects.suspend,frame(t){try{frame(t)}catch(error){fail(error)}},
    report:()=>({phase,mode,route:+pass.value,ticks:race?.ticks,controller:pad.pads.map(p=>p?.index??null),
      screens:seats.map((s,i)=>{const g=race?.games[i],p=g?.player
        return {...s.profileOf(),x:p?.x,z:p?.z,s:p?.s,kmh:p?.v*3.6,rpm:p?.rpm,gear:p?.gear,
          rear:!!g?.lookBack,yaw:s.look.yaw,steer:p?.steer,gap:g?.match.gap,draws:worlds[i].renderer.info.render.calls,
          finish:race?.finished[i],sound:!!effects.voices[i].g}})})}
}
