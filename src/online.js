import { worldName,nextWorld } from './districts.js'
import { Peer } from './peer.js'
import { LanLink } from './lan.js'
import { QuickLink,normalizeRoom,randomRoom } from './quick-link.js'
import { pairing } from './pairing.js'
import { models,paints,rims } from './garage.js'
import { Duel,profile,matchRules,heroes } from './duel.js'
import './online.css'
import './lan.css'

const get=id=>document.getElementById(id)
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const updateArcade='Update both games for Arcade.'
const badge=(i)=>`<i class="pilot p${i}" aria-hidden="true"></i>`
const markup=`
<div id="lobby">
  <div class="heading"><h2>Online <em id="roomMode">1 vs 1</em></h2>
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
        <button data-len="-2">Arcade</button>
      </div>
      <button id="stage">World <b></b></button>
      <div id="raceRules">
        <button id="lives">Lives <b></b></button>
        <button id="traffic">Traffic <b></b></button>
        <button id="collisions" hidden>Collisions <b></b></button>
      </div>
      <p id="ruleHint"></p>
    </div>
  </div>
  <div id="methods" role="group" aria-label="Connect a friend">
    <button id="methodLan" data-method="lan"><svg viewBox="0 0 24 24"><path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r="1"/></svg>Wi-Fi LAN</button>
    <button id="methodCode" data-method="code">Short code</button>
    <button id="pairMode" data-method="qr">Hotspot QR</button>
  </div>
  <div id="lanPanel" hidden>
    <div id="lanControls">
      <div><button id="lanRefresh" aria-label="Refresh nearby rooms"><svg viewBox="0 0 24 24"><path d="M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-15-3m-1 5a8 8 0 0 0 15 3"/></svg></button>
        <span><b id="lanState" role="status"></b><small>Same Wi-Fi · Internet for discovery</small></span></div>
      <button id="lanHost" class="primary">Create LAN</button>
    </div>
    <div id="nearbyRooms" aria-label="Nearby rooms"></div>
  </div>
  <div id="connectInfo"><p id="network" role="status"></p></div>
  <footer id="pairActions">
    <input id="shortCode" type="text" aria-label="Room code" placeholder="Code · ZXC" spellcheck="false" autocorrect="off" autocomplete="off" enterkeyhint="go" autocapitalize="characters">
    <button id="joinRoom">Join room</button><button id="hostRoom" class="primary">Create room</button>
  </footer>
  <footer id="matchActions" hidden><button id="disconnect">Leave room</button><button id="readyRace" class="primary">Ready</button></footer>
</div>
<div id="pairArea" hidden></div>
<div id="lanWait" hidden>
  <div class="radar"><svg><use href="#i-car"/></svg></div>
  <small id="lanLabel">Wi-Fi LAN</small>
  <h2 id="lanTitle" role="status"></h2>
  <p id="lanHint"></p>
  <div id="lanRequest" hidden>
    <div class="nearbyDriver"><i class="pilot"></i><strong></strong><span></span></div>
    <footer><button id="lanDecline">Decline</button><button class="primary" id="lanAccept">Accept</button></footer>
  </div>
  <footer><button id="lanCancel">Back</button><button id="lanQR">Hotspot QR</button></footer>
</div>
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
  let method=navigator.onLine===false?'qr':'lan'
  let discovery=null
  nick.value=saved.nick||'Driver '+String(random()%900+100)
  let peer=null,friend=null,friendArcade=false,host=true,clean=null,ready=false,match=null,inside=false
  let rules=matchRules(saved.rules||{abyss:saved.abyss})
  let ping=0,timer,rtt=0,offset=0
  let revision=0,pending=null,lastRx=0,alarm
  const send=message=>peer?.send(message)===true
  const me=()=>profile({nick:nick.value,hero:saved.hero,variant:saved.variant,...saved.tunes[saved.variant]})
  const sendProfile=()=>send({type:'profile',arcade:true,data:me()})
  const incompatible=()=>!!friend&&rules.length===-2&&!friendArcade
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
    const drift=rules.length===-1,arcade=rules.length===-2
    const locked=!host||pending!==null
    get('roomMode').textContent=arcade?'Free ride':'1 vs 1'
    get('raceRules').hidden=drift
    get('ruleBox').inert=locked
    get('roomTitle').textContent=connected?(host?'Your rules':'Host rules'):'Room rules'
    for(const b of get('format').children)b.setAttribute('aria-pressed',String(rules.length===+b.dataset.len))
    get('stage').querySelector('b').textContent=worldName(rules.abyss)
    get('lives').hidden=arcade
    get('lives').querySelector('b').textContent=arcade?'':rules.lives===3?'♥ ♥ ♥':'♥'
    get('collisions').hidden=!arcade
    for(const id of ['traffic','collisions']){
      const button=get(id)
      button.querySelector('b').textContent=rules[id]?'On':'Off'
      button.setAttribute('aria-pressed',String(!!rules[id]))
      button.disabled=locked||(id==='traffic'?!rules.length:!arcade)
    }
    get('ruleHint').textContent=incompatible()?updateArcade:
      arcade?'Eight lanes · Unlimited hits. '+(rules.collisions?'You can bump each other.':'You pass through each other.'):
      drift?'Switchback · One lap. Most drift points wins. Wall hits break your chain.':
      (rules.length?'First across the line wins.':'Last car · Outdistance your friend.')+' Cars can pass through each other.'
    get('methods').hidden=connected
    const lan=method==='lan'
    for(const b of get('methods').children)b.setAttribute('aria-pressed',String(method===b.dataset.method))
    get('lanPanel').hidden=connected||!lan
    get('pairActions').hidden=connected||lan
    get('connectInfo').hidden=!connected&&lan
    code.hidden=method!=='code'
    get('matchActions').hidden=!connected
    get('readyRace').disabled=pending!==null||host&&!ready||incompatible()
    const action=arcade?'Start ride':'Start duel'
    get('readyRace').textContent=pending!==null?'Syncing…':host?(ready?action:'Waiting…'):ready?'Unready':'Ready'
    get('roomCar').disabled=nick.disabled=get('heroes').inert=pending!==null||ready&&!host
    if(connected){
      const driver=arcade?'friend':'rival'
      const hint=host?(ready?(arcade?'Friend ready':'Rival ready'):'Waiting for your '+driver):
        ready?'Waiting for the host':arcade?'Tap Ready to ride':'Tap Ready to race'
      status((lan?'LAN · ':'Connected · ')+(rtt?Math.round(rtt)+' ms · ':'')+hint)
    }
    else if(!lan)status(method==='code'?'Pick a shared code or leave it blank to create one. Uses PeerJS online.':'Same Wi-Fi or hotspot. Exchange two QR codes without a room service.')
  }
  function update(){
    saved.nick=nick.value
    save()
    if(friend)sendProfile()
    draw()
  }
  function edit(data){
    if(!host||match||pending!==null)return
    if(data.length===-2&&friend&&!friendArcade){notify(updateArcade);return}
    rules=matchRules({...rules,...data})
    if(rules.length===0)rules.traffic=true
    saved.rules=rules
    save()
    ready=false
    send({type:'rules',data:rules,revision:++revision})
    draw()
  }
  function stopSearch(){
    discovery?.close()
    discovery=null
    get('nearbyRooms').replaceChildren()
  }
  function teardown(){
    get('lanWait').hidden=true
    clean?.()
    clean=null
    get('pairArea').hidden=true
    get('quickWait').hidden=true
    get('lobby').hidden=false
  }
  function close(reason,restart=true){
    stopSearch()
    clearInterval(timer)
    clearTimeout(alarm)
    pending=null
    revision=0
    teardown()
    peer?.close()
    peer=null
    const inGame=!!match
    friend=match=null
    friendArcade=false
    ready=false
    host=true
    rtt=offset=0
    rules=matchRules(saved.rules||{abyss:saved.abyss})
    draw()
    if(inGame)stop()
    if(method==='lan'&&inside){
      if(reason)nearbyStatus(reason)
      else if(restart)search()
    }else if(reason)status(reason)
  }
  function leave(){
    if(clean){close();return}
    close(null,false)
    exit()
  }
  function startMatch(id,at){
    if(!friend||match)return
    clearTimeout(alarm)
    pending=null
    ready=false
    match=new Duel(id,rules,host,friend,at,send,finish,()=>rtt)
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
      friendArcade=m.arcade===true
      if(incompatible())standDown()
      else draw()
      return
    }
    if(!friend)return
    if(m.type==='rules'&&!host&&!match&&Number.isInteger(m.revision)){
      revision=m.revision
      rules=matchRules(m.data)
      ready=false
      draw()
    }else if(m.type==='ready'&&host&&!match&&revision===m.revision){
      ready=m.yes===true&&!incompatible()
      if(!ready&&pending!==null)standDown()
      draw()
    }else if(m.type==='cancel'&&!match&&m.id===pending){
      pending=null
      standDown()
    }else if(m.type==='prepare'&&!host&&!match&&Number.isInteger(m.id)){
      if(!ready||incompatible()||revision!==m.revision||!inside||!available()){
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
  function makeLink(Link,extra={}){
    const link=new Link({
      ...extra,
      onMessage:receive,onClose:reason=>{
        if(link===discovery){stopSearch();nearbyStatus(reason)}
        else if(link===peer)close(reason)
      },
      onOpen(){
        if(peer!==link)return
        teardown()
        sendProfile()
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
    return link
  }
  function hideLobby(){
    get('lobby').hidden=true
    room.scrollTop=0
  }
  function pair(asHost){
    if(peer||method==='lan')return
    const quick=method==='code'
    const name=normalizeRoom(code.value)||(asHost&&!code.value.trim()?randomRoom():'')
    if(quick&&!name){
      status(/^HW1[AO]\./.test(code.value.trim())?'Long code? Tap Hotspot QR, then Join room.':'Use 3–8 letters or digits. Enter the code the host picked.')
      code.focus()
      return
    }
    unlock()
    update()
    host=asHost
    const link=peer=makeLink(quick?QuickLink:Peer)
    hideLobby()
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
  function nearbyStatus(message){
    get('lanState').textContent=message
    get('lanPanel').classList.toggle('scanning',!!discovery)
  }
  function showDriver(node,who,description){
    node.querySelector('i').className='pilot p'+who.hero
    node.querySelector('strong').textContent=who.nick
    node.querySelector('span').textContent=description
    node.style.setProperty('--coat',hex(paints[who.paint][1]))
  }
  function waitForLan(title,hint){
    hideLobby()
    get('lanWait').hidden=false
    get('lanRequest').hidden=true
    get('lanTitle').textContent=title
    get('lanHint').textContent=hint
    clean=()=>{get('lanWait').hidden=true}
  }
  function presentRooms(list){
    if(!discovery)return
    nearbyStatus(list.length?list.length===1?'1 nearby room':list.length+' nearby rooms':'Looking for rooms…')
    const buttons=list.map(({info,join})=>{
      const who=profile(info.driver)
      const mode=matchRules(info.rules)
      const arcade=mode.length===-2
      const format=arcade?'Arcade':mode.length===-1?'Drift':mode.length?mode.length/1000+' km':'Last car'
      const detail=arcade?'\nTraffic '+(mode.traffic?'on':'off')+' · Collisions '+(mode.collisions?'on':'off'):''
      const button=document.createElement('button')
      button.className='nearbyDriver'
      button.classList.toggle('arcade',arcade)
      button.innerHTML='<i class="pilot"></i><strong></strong><span></span><b>Join ›</b>'
      showDriver(button,who,format+' · '+worldName(mode.abyss)+detail)
      button.onclick=()=>{
        if(!discovery||peer)return
        unlock()
        update()
        if(!join(me())){search();return}
        host=false
        peer=discovery
        discovery=null
        waitForLan('Joining '+who.nick,'Waiting for the driver to accept your request.')
      }
      return button
    })
    get('nearbyRooms').replaceChildren(...buttons)
    if(buttons.length&&!room.querySelector('input:focus')){
      buttons[0].scrollIntoView({block:'nearest'})
    }
  }
  function search(){
    if(!inside||method!=='lan'||peer||document.hidden)return
    stopSearch()
    discovery=makeLink(LanLink,{ready:()=>nearbyStatus('Looking for rooms…'),rooms:presentRooms})
    nearbyStatus('Finding your network…')
    discovery.start(false)
  }
  function advertise(){
    if(peer||method!=='lan')return
    stopSearch()
    unlock()
    update()
    host=true
    waitForLan('Creating room…','Stay on the same Wi-Fi network as your friend.')
    const ready=()=>waitForLan('Room open','Ask your friend to open Online → Wi-Fi LAN and tap '+me().nick+'.')
    peer=makeLink(LanLink,{
      preview:()=>({driver:me(),rules}),
      ready,
      request(data){
        if(!data){ready();return}
        const who=profile(data)
        waitForLan('Join request','Only accept the friend you expect.')
        const card=get('lanRequest')
        showDriver(card,who,models[who.variant][0]+' · '+heroes[who.hero])
        card.hidden=false
      }
    })
    peer.start(true)
  }
  function setMethod(next){
    if(peer)return
    stopSearch()
    method=next
    draw()
    if(next==='lan')search()
  }
  for(const button of get('methods').children)button.onclick=()=>setMethod(button.dataset.method)
  get('lanHost').onclick=advertise
  get('lanRefresh').onclick=search
  get('lanCancel').onclick=()=>close()
  get('lanAccept').onclick=()=>peer?.accept()
  get('lanDecline').onclick=()=>peer?.decline()
  get('lanQR').onclick=()=>{const role=host;close(null,false);setMethod('qr');pair(role)}
  get('abortLink').onclick=()=>close()
  get('qrInstead').onclick=get('lanQR').onclick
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
  get('collisions').onclick=()=>{if(rules.length===-2)edit({collisions:!rules.collisions})}
  get('readyRace').onclick=()=>{
    if(!friend||match||!available()||pending!==null)return
    if(incompatible()){notify(updateArcade);return}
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
      stopSearch()
      if(!host||pending!==null)standDown()
    }else{
      lastRx=performance.now()
      search()
    }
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
      if(!discovery)search()
    },
    show(visible){
      room.hidden=!visible
      inside=visible
      if(!visible)stopSearch()
    },
    leave,
    setPaused(paused){
      if(!match||match.finished)return
      match.paused=paused
      send({type:paused?'pause':'resume',id:match.id})
    }
  }
}
