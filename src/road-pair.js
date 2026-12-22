import {CoDrive} from './co-drive.js'
import {restartLocalPass} from './split-game.js'
import {onPass} from './pass-run.js'
import {splitInput} from './split-input.js'
import {driverFinish} from './plate.js'
import {profile} from './duel.js'

// Hold on to the preview's second canvas. The primary game still owns its
// menu, simulation clock, pause, map, online peer and radio.
export function roadPair({dialog:setup,worlds,seats,keys,saved,effects,station,save}){
  const dialog=document.createElement('div')
  dialog.id='twoUp'
  dialog.setAttribute('open','')
  dialog.append(...setup.children)
  const [main,right]=worlds,[left,second]=dialog.querySelectorAll('.duoSide')
  const passengerCanvas=right.renderer.domElement
  const canvas=document.getElementById('canvas'),dash=document.getElementById('dash')
  const anchor=document.createComment('Single driver')
  const passenger=seats[1],sound=effects.voices[1]
  const pilot=seats[0].profileOf()
  const pause=dialog.querySelector('#duoPause')
  const ui=document.documentElement
  dialog.classList.add('sharedRoad')
  dialog.setAttribute('aria-label','Two drivers')
  dialog.dataset.phase='drive'
  const controls=splitInput(saved,keys,action)
  let pair,api,live=false,disposed=false,mode,now=0,dt=0
  const release=()=>{
    controls.release()
    passenger.look.clear()
    if(pair)passenger.audio(pair.games[1],0,false)
  }
  function drive(g){
    if(!mode)return
    if(pair?.games[0]!==g){
      pair?.disconnect()
      const first=profile({...driverFinish(saved),nick:saved.nick,variant:saved.variant})
      const guest=profile(passenger.driver())
      if(guest.nick==='Player 2')guest.nick=Array.from(first.nick).slice(0,10).join('')+' · 2'
      if(first.nick===guest.nick)guest.nick=Array.from(guest.nick).slice(0,11).join('')+' P2'
      pair=new CoDrive(g,mode,[first,guest],saved)
      const seat=pair.games[1]
      pair.secondLine=api.secondSeat(seat,guest.nick,()=>pair?.games[1]===seat)
      passenger.bind(pair)
      if(!dialog.isConnected){
        canvas.before(anchor)
        left.prepend(canvas,dash)
        document.body.insertBefore(dialog,document.getElementById('hud'))
        ui.classList.add('twoDrivers')
        main.viewport(left)
        right.viewport(second)
      }
    }
    sound.setMix(saved.levels)
    sound.set(false,!saved.muted&&saved.effects)
    right.setRange(saved.graphics.saver?'near':saved.drawDistance)
    right.setQuality(saved.quality)
    right.weatherEffects(saved.rainFX)
    right.cityCameraShake(saved.cityCameraShake!==false,saved.passCamera===true)
    dialog.dataset.phase='drive'
    live=true
    effects.resume()
  }
  function leave(){
    release()
    if(pair){
      pair.disconnect()
      pair=null
      saved.split.drivers[1]=passenger.profileOf()
      save()
    }
    live=false
    mode=null
    if(dialog.isConnected){
      anchor.replaceWith(canvas,dash)
      dialog.remove()
      dash.hidden=true
      main.viewport(null)
      ui.classList.remove('twoDrivers')
    }
  }
  function phase(next,g){
    if(next==='drive'){
      if(mode)drive(g)
    }else if(next==='pause'){
      release()
      live=false
    }else if(pair)leave()
  }
  function prepare(length){
    mode=length===-5?'city':length===-2?'highway':length===-4?'downhill':'drift'
  }
  function key(e){
    if(!live||e.ctrlKey||e.altKey||e.metaKey||e.code==='Escape')return
    if(e.target.matches?.('input,textarea,select')||document.querySelector('dialog[open]:not(#twoUp)')){
      if(e.type==='keyup')controls.key(e)
      return
    }
    if(controls.key(e)||e.code!=='Tab'){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  }
  function action(i,cmd){
    if(!live)return
    if(cmd==='pause')return api.pause()
    if(cmd==='Map')return api.map(i)
    if(cmd==='Restart pass'){
      const g=pair.games[i]
      if(!onPass(g)||!api.canRetry())return
      if(!i)return api.restartPass()
      const a=pair.games[0],open=a.openLAN??a.match
      const lane=open?(open.host?-5.7:5.7):1.9
      if(!restartLocalPass(g,lane,performance.now()))return passenger.announce('Start lanes busy')
      controls.states[i].lock=false
      passenger.look.clear()
      passenger.announce('Back at the start')
      return
    }
    if(cmd==='Meet up'){
      if(!pair.join(i))api.notify('Find an open road to regroup')
      else api.notify('P'+(i+1)+' regrouped')
      return
    }
    if(cmd==='next'||cmd==='prev'){
      station(cmd==='next'?1:-1)
      return
    }
    if(!i)return api.action(cmd)
    if(cmd==='Camera')passenger.camera()
    if(cmd==='Center view')passenger.look.center()
    if(cmd==='Recover'&&pair.recover())passenger.announce('Back on the road')
    if(cmd==='Horn')passenger.horn()
    if(cmd==='Gas lock'){
      const input=controls.states[1]
      input.lock=!input.lock
      passenger.announce(input.lock?'Gas lock on':'Gas lock off')
    }
  }
  function poll(t,seconds){
    dt=seconds
    now=t
    const [a,b]=controls.poll(t,pair.games,'drive')
    if(!live)return
    api.rear(a.rear)
    if(!b.rear)passenger.look.stick(b.panX,b.panY,dt)
    if(!a.rear)api.look.stick(a.panX,a.panY,dt)
  }
  // The split setup handed us this canvas and removed its loss listener.
  // Only the owner can detach the second driver without ending the ride.
  function secondaryLost(){
    if(!disposed)api.secondaryLost()
  }
  function init(callbacks){
    api=callbacks
    pause.onclick=api.pause
    pause.lastElementChild.textContent='Pause'
    window.addEventListener('keydown',key,true)
    window.addEventListener('keyup',key,true)
    passengerCanvas.addEventListener('webglcontextlost',secondaryLost)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    passengerCanvas.removeEventListener('webglcontextlost',secondaryLost)
    leave()
    window.removeEventListener('keydown',key,true)
    window.removeEventListener('keyup',key,true)
    effects.close()
    right.dispose()
  }
  return {pilot,init,prepare,phase,leave,dispose,poll,release,suspendAudio:effects.suspend,
    warm(ms){return right.warmCity(ms,saved.cityPark)},
    get active(){return live},
    get requested(){return !!mode},
    get game(){return pair},
    get state(){return controls.states[0]},
    step(){pair.step(controls.states[1],now)},
    draw(dt){passenger.draw(pair,now,dt)},
    get cap(){return right.target},
    audio(dt){passenger.audio(pair.games[1],dt,true)},
    report(){
      return {phase:live?'drive':pair?'pause':'ready',mode,controller:controls.pads.map(p=>p?.index??null),
        screens:pair?.games.map((g,i)=>({nick:pair.profiles[i].nick,variant:g.player.variant,view:i?passenger.view:saved.view,
          x:g.player.x,z:g.player.z,s:g.player.s,kmh:g.player.v*3.6,rear:!!g.lookBack,yaw:i?passenger.look.yaw:api.look.yaw,
          area:g.district,weather:g.weather?.mode,draws:worlds[i].renderer.info.render.calls}))}
    }}
}
