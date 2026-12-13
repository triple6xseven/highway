import { worldName,nextWorld } from './districts.js'
import { Peer } from './peer.js'
import { QuickLink,normalizeRoom,randomRoom } from './quick-link.js'
import { pairing } from './pairing.js'
import { models,paints,rims } from './garage.js'
import { Duel,profile,matchRules,heroes } from './duel.js'
import './online.css'

const get=id=>document.getElementById(id)
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const badge=(i)=>`<i class="pilot p${i}" aria-hidden="true"></i>`
const markup=`
<div id="lobby">
  <div class="heading"><h2>Online <em>1 vs 1</em></h2>
    <button class="round" id="quitOnline" aria-label="Leave room"><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="club">
    <div>
      <label for="nick">Nickname</label>
      <input id="nick" type="text" maxlength="14" autocomplete="off" spellcheck="false" placeholder="Driver">
      <small>Hero</small>
      <div id="heroes">${heroes.map((name,i)=>`<button data-hero="${i}">${badge(i)}${name}</button>`).join('')}</div>
      <button id="roomCar"><div><strong></strong><span></span></div><svg><use href="#i-next"/></svg></button>
      <div id="opponent" hidden><i class="pilot"></i><div><strong></strong><span></span></div></div>
    </div>
    <div id="ruleBox">
      <small id="roomTitle">Room rules</small>
      <div id="format" class="group">
        <button data-len="1000">1 km</button><button data-len="3000">3 km</button>
        <button data-len="0">Last car</button><button data-len="-1">Drift</button>
      </div>
      <button id="stage">World <b></b></button>
      <div id="raceRules">
        <button id="lives">Lives <b></b></button>
        <button id="traffic">Traffic <b></b></button>
      </div>
      <p id="ruleHint"></p>
    </div>
  </div>
  <div id="connectInfo"><p id="network" role="status"></p><button id="pairMode">Hotspot QR</button></div>
  <footer id="pairActions">
    <input id="shortCode" type="text" aria-label="Room code" placeholder="Code · ZXC" spellcheck="false" autocorrect="off" autocomplete="off" enterkeyhint="go" autocapitalize="characters">
    <button id="joinRoom">Join room</button><button id="hostRoom" class="primary">Create room</button>
  </footer>
  <footer id="matchActions" hidden><button id="disconnect">Leave room</button><button id="readyRace" class="primary">Ready</button></footer>
</div>
<div id="pairArea" hidden></div>
<div id="quickWait" hidden>
  <small id="roomState" role="status">Creating room…</small>
  <output id="invite"></output>
  <p id="inviteInfo">Keep this window open.</p>
  <footer><button id="abortLink">Back</button><button id="qrInstead">Hotspot QR</button></footer>
</div>`

export function online(saved,{save,openGarage,launch,stop,exit,finish,pause,resume,unlock,available,notify}){
  document.documentElement.style.setProperty('--portrait','url("'+new URL('./zxc.webp',document.baseURI).href+'")')
  const room=document.createElement('section')
  room.id='room'
  room.className='panel'
  room.hidden=true
  room.setAttribute('role','dialog')
  room.setAttribute('aria-label','Online')
  room.innerHTML=markup
  get('veil').append(room)
  const nick=get('nick')
  const code=get('shortCode')
  let quick=navigator.onLine!==false
  nick.value=saved.nick||'Driver '+String(random()%900+100)
  let peer=null,friend=null,host=true,clean=null,ready=false,match=null,inside=false
  let rules=matchRules(saved.rules||{abyss:saved.abyss})
  let ping=0,timer,rtt=0,offset=0
  let revision=0,pending=null,lastRx=0,alarm
  const send=message=>peer?.send(message)===true
  const me=()=>profile({nick:nick.value,hero:saved.hero,variant:saved.variant,...saved.tunes[saved.variant]})
  function paintCard(el,who){
    const paint=paints[who.paint],rim=rims[who.rim]
    el.style.setProperty('--coat',hex(paint[1]))
    el.style.setProperty('--alloy',hex(rim[1]))
    el.querySelector('strong').textContent=el.id==='roomCar'?'Garage · '+models[who.variant][0]:who.nick+' · '+heroes[who.hero]
    el.querySelector('span').textContent=(el.id==='roomCar'?'':models[who.variant][0]+' · ')+paint[0]+' · '+rim[0]+(who.stripe?' · Stripes':'')
  }
  function status(msg){get('network').textContent=msg}
  function draw(){
    const self=me()
    for(const b of get('heroes').children)b.setAttribute('aria-pressed',String(+b.dataset.hero===self.hero))
    paintCard(get('roomCar'),self)
    const connected=!!friend
    get('opponent').hidden=!connected
    if(connected){
      get('opponent').querySelector('i').className='pilot p'+friend.hero
      paintCard(get('opponent'),friend)
    }
    const drift=rules.length===-1
    get('raceRules').hidden=drift
    get('ruleBox').inert=!host||pending!==null
    get('roomTitle').textContent=connected?(host?'Your rules':'Host rules'):'Room rules'
    for(const b of get('format').children)b.setAttribute('aria-pressed',String(rules.length===+b.dataset.len))
    get('stage').querySelector('b').textContent=worldName(rules.abyss)
    get('lives').querySelector('b').textContent=rules.lives===3?'♥ ♥ ♥':'♥'
    get('traffic').querySelector('b').textContent=rules.traffic?'On':'Off'
    get('traffic').disabled=!rules.length
    get('ruleHint').textContent=drift?'Switchback · One lap. Most drift points wins. Wall hits break your chain.':
      (rules.length?'First across the line wins.':'Last car · Outdistance your friend.')+' Cars can pass through each other.'
    get('pairActions').hidden=connected
    get('pairMode').hidden=connected
    get('pairMode').textContent=quick?'Hotspot QR':'Short code'
    code.hidden=!quick
    get('matchActions').hidden=!connected
    get('readyRace').disabled=pending!==null||host&&!ready
    get('readyRace').textContent=pending!==null?'Syncing…':host?(ready?'Start duel':'Waiting…'):ready?'Unready':'Ready'
    get('roomCar').disabled=nick.disabled=get('heroes').inert=pending!==null||ready&&!host
    if(connected)status('Connected · '+(rtt?Math.round(rtt)+' ms · ':'')+(host?(ready?'Rival ready':'Waiting for your rival'):ready?'Waiting for the host':'Tap Ready to race'))
    else status(quick?'Pick a shared code or leave it blank to create one. Uses PeerJS online.':'Same Wi-Fi or hotspot. Exchange two QR codes without a room service.')
  }
  function update(){
    saved.nick=nick.value
    save()
    if(friend)send({type:'profile',data:me()})
    draw()
  }
  function edit(data){
    if(!host||match)return
    rules=matchRules({...rules,...data})
    if(rules.length===0)rules.traffic=true
    saved.rules=rules
    save()
    ready=false
    send({type:'rules',data:rules,revision:++revision})
    draw()
  }
  function teardown(){
    clean?.()
    clean=null
    get('pairArea').hidden=true
    get('quickWait').hidden=true
    get('lobby').hidden=false
  }
  function close(reason){
    clearInterval(timer)
    clearTimeout(alarm)
    pending=null
    revision=0
    teardown()
    peer?.close()
    peer=null
    const inGame=!!match
    friend=match=null
    ready=false
    host=true
    rtt=offset=0
    rules=matchRules(saved.rules||{abyss:saved.abyss})
    draw()
    if(reason)status(reason)
    if(inGame){stop();if(reason)status(reason)}
  }
  function leave(){
    if(clean){close();return}
    close()
    exit()
  }
  function startMatch(id,at){
    if(!friend||match)return
    clearTimeout(alarm)
    pending=null
    ready=false
    match=new Duel(id,rules,host,friend,at,send,finish)
    launch(match)
  }
  function standDown(){
    if(!friend||match)return
    if(pending!==null)send({type:'cancel',id:pending})
    else if(!host&&ready)send({type:'ready',yes:false,revision})
    ready=false
    pending=null
    clearTimeout(alarm)
    draw()
  }
  function waitForPeer(id){
    pending=id
    clearTimeout(alarm)
    alarm=setTimeout(standDown,5500)
    draw()
  }
  function receive(m){
    lastRx=performance.now()
    if(m.type==='ping'){send({type:'pong',t:m.t,clock:performance.now()});return}
    if(m.type==='pong'&&m.t===ping&&Number.isFinite(m.clock)){
      rtt=performance.now()-ping
      offset=m.clock-ping-rtt*.5
      if(inside&&!match&&friend)draw()
      return
    }
    if(m.type==='profile'&&!match){
      friend=profile(m.data)
      draw()
      return
    }
    if(!friend)return
    if(m.type==='rules'&&!host&&!match&&Number.isInteger(m.revision)){
      revision=m.revision
      rules=matchRules(m.data)
      ready=false
      draw()
    }else if(m.type==='ready'&&host&&!match&&revision===m.revision){
      ready=m.yes===true
      if(!ready&&pending!==null)standDown()
      draw()
    }else if(m.type==='cancel'&&!match&&m.id===pending){
      pending=null
      standDown()
    }else if(m.type==='prepare'&&!host&&!match&&Number.isInteger(m.id)){
      if(!ready||revision!==m.revision||!inside||!available()){
        send({type:'cancel',id:m.id})
        return
      }
      waitForPeer(m.id)
      send({type:'ack',id:m.id})
    }else if(m.type==='ack'&&host&&ready&&m.id===pending&&pending!==null){
      const at=performance.now()+3000
      if(inside&&available()&&send({type:'start',id:m.id,at}))startMatch(m.id,at)
      else standDown()
    }else if(m.type==='start'&&!host&&!match&&Number.isInteger(m.id)&&Number.isFinite(m.at)){
      if(!ready||m.id!==pending||!inside||!available()){
        send({type:'lobby',id:m.id})
        standDown()
        return
      }
      const now=performance.now()
      const delay=rtt?Math.max(300,Math.min(3500,m.at-offset-now)):2900
      startMatch(m.id,now+delay)
    }else if(m.type==='lobby'&&match&&match.id===m.id){
      match=null
      ready=false
      stop()
      draw()
    }else if(match&&m.id===match.id&&!match.finished){
      if(m.type==='pause'){match.paused=true;pause(true)}
      else if(m.type==='resume'){match.paused=false;resume(true)}
      else match.receive(m)
    }
  }
  function pair(asHost){
    if(peer)return
    const name=normalizeRoom(code.value)||(asHost&&!code.value.trim()?randomRoom():'')
    if(quick&&!name){
      status(/^HW1[AO]\./.test(code.value.trim())?'Long code? Tap Hotspot QR, then Join room.':'Use 3–8 letters or digits. Enter the code the host picked.')
      code.focus()
      return
    }
    unlock()
    update()
    host=asHost
    const Link=quick?QuickLink:Peer
    const link=peer=new Link({
      onMessage:receive,onClose:reason=>close(reason),
      onOpen(){
        if(peer!==link)return
        teardown()
        send({type:'profile',data:me()})
        if(host)send({type:'rules',data:rules,revision})
        lastRx=performance.now()
        function check(){
          ping=performance.now()
          if(!document.hidden&&ping-lastRx>30000){
            close('Connection lost. Check your hotspot and create a new room.')
            return
          }
          if(match&&!match.finished&&!match.paused&&ping-lastRx>10000){
            pause(false)
            notify('Connection interrupted. Waiting for your friend.')
          }
          send({type:'ping',t:ping})
        }
        check()
        timer=setInterval(check,3000)
      }
    })
    get('lobby').hidden=true
    room.scrollTop=0
    if(quick){
      code.value=name
      get('quickWait').hidden=false
      get('invite').textContent=name
      get('roomState').textContent=host?'Creating room…':'Joining room…'
      get('inviteInfo').textContent='Connecting through PeerJS. Keep this window open.'
      clean=()=>{get('quickWait').hidden=true}
      link.start(host,name,()=>{
        get('roomState').textContent='Room open · Waiting for a friend'
        get('inviteInfo').textContent='On the other device, enter this code and tap Join room. Only share it with your friend.'
      })
      return
    }
    get('pairArea').hidden=false
    clean=pairing(get('pairArea'),link,host,()=>close())
  }
  get('pairMode').onclick=()=>{quick=!quick;draw()}
  get('abortLink').onclick=()=>close()
  get('qrInstead').onclick=()=>{const role=host;close();quick=false;pair(role)}
  code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();pair(false)}}
  get('hostRoom').onclick=()=>pair(true)
  get('joinRoom').onclick=()=>pair(false)
  get('quitOnline').onclick=leave
  get('disconnect').onclick=()=>close()
  nick.oninput=update
  get('roomCar').onclick=openGarage
  for(const b of get('heroes').children)b.onclick=()=>{saved.hero=+b.dataset.hero;update()}
  for(const b of get('format').children)b.onclick=()=>edit({length:+b.dataset.len})
  get('stage').onclick=()=>edit({abyss:nextWorld(rules.abyss)})
  get('lives').onclick=()=>edit({lives:rules.lives===1?3:1})
  get('traffic').onclick=()=>edit({traffic:!rules.traffic})
  get('readyRace').onclick=()=>{
    if(!friend||match||!available()||pending!==null)return
    unlock()
    if(host&&ready){
      const id=random()
      if(send({type:'prepare',id,revision}))waitForPeer(id)
    }else if(!host){
      ready=!ready
      send({type:'ready',yes:ready,revision})
      draw()
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(!host||pending!==null)standDown()
    }
    else lastRx=performance.now()
  })
  return {
    standDown,
    get match(){return match},
    enter(){
      inside=true
      if(match){
        send({type:'lobby',id:match.id})
        match=null
        ready=false
      }
      room.scrollTop=0
      update()
    },
    show(visible){room.hidden=!visible;inside=visible},
    leave,
    setPaused(paused){
      if(!match||match.finished)return
      match.paused=paused
      send({type:paused?'pause':'resume',id:match.id})
    }
  }
}
