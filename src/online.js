import {shareGameRoot} from './link/origins.js'
import {incompatibleMountainFleet} from './fleet-compat.js'
import { passes } from './touge-track.js'
import {isSharedPass,globalPassSuffix} from './mountain-contract.js'
import { handlingFor,quickRules } from './drive-profile.js'
import { CityMatch,cityAdmission,cityProtocol,introduction } from './city/session.js'
import { convoy } from './convoy.js'
import {peerSilenceMs,peerSilenceAction,guardRoamReturn,pauseVersion,awayDelivery,receiveAway,setAway} from './online-pause.js'
import { MountainMatch,tandemProtocol,descentVersion } from './tandem.js'
import { openCard, sameRide, openVersion, liveSnapshot, validSnapshot } from './open-ride.js'
import { installSocialRide } from './social-ride.js'
import './social-ride.css'
import './quick-chat.css'
import './open-ride.css'
import { worldName,nextWorld } from './districts.js'
import { Peer } from './peer.js'
import { LanLink } from './lan.js'
import {homeWord} from './lan-route.js'
import { QuickLink,normalizeRoom,randomRoom } from './quick-link.js'
import { pairing } from './pairing.js'
import { models,rims } from './garage.js'
import {paintOf,paintLabel} from './paint.js'
import {weatherVersion,weatherName,nextWeather} from './conditions.js'
import { ruleset } from './physics/version.js'
import { Duel,profile,localDriverProfile,matchRules,heroes,driveOptions,driveLabel,freeHandling,mountainMode } from './duel.js'
import {PassengerLink} from './passenger-link.js'
import { PrintLink } from './vinyl-wire.js'
import { Crew } from './crew.js'
import { roomAttempt } from './room-attempt.js'
import { lobbyRules } from './lobby-rules.js'
import { readRoomLatency,posePeerRtt,cityMotionRtt,RoomProbes,roomPingIntervalMs } from './room-latency.js'
import { createRecords } from './records.js'
import { showRecords } from './scoreboard.js'
import './online.css'
import './lan.css'

const get=id=>document.getElementById(id)
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const handlingProtocol='drive2-'+ruleset
const updateArcade='Update both games for Free Roam.'
const badge=(i)=>`<i class="pilot p${i}" aria-hidden="true"></i>`
const markup=`
<div id="lobby">
  <div class="heading"><h2>Online <em id="roomMode">1 vs 1</em><span id="lanOnline" hidden></span></h2>
    <button id="statsToggle" aria-controls="duoStats" aria-expanded="false" title="Driver stats"><svg><use href="#i-cup"/></svg><span></span></button>
    <button class="round" id="quitOnline" aria-label="Leave room"><svg><use href="#i-close"/></svg></button>
  </div>
  <section id="duoStats" hidden aria-label="Driver stats"></section>
  <div id="roomSetup">
  <div id="driverRow">
    <input id="nick" aria-label="Nickname" type="text" maxlength="14" autocomplete="off" spellcheck="false" placeholder="Nickname">
    <button id="carBack" aria-label="Previous car">‹</button>
    <button id="driverToggle" aria-controls="driverEditor" aria-expanded="false" aria-label="Hero and car">
      <i class="pilot"></i><b></b><svg><use href="#i-next"/></svg>
    </button>
    <button id="carForward" aria-label="Next car">›</button>
  </div>
  <div id="driverEditor" hidden>
      <small>Hero</small>
      <div id="heroes">${heroes.map((name,i)=>`<button data-hero="${i}">${badge(i)}${name}</button>`).join('')}</div>
      <button id="roomCar"><div><strong></strong><span></span></div><svg><use href="#i-next"/></svg></button>
  </div>
  <div id="opponent" hidden><i class="pilot"></i><div><strong></strong><span></span></div></div>
  <div id="friendBar"></div>
  <div id="roomTools">
    <button id="roomProfile">Profile</button>
    <button id="ruleToggle" aria-controls="ruleBox" aria-expanded="false">
      <svg><use href="#i-gear"/></svg>Rules <b></b><svg><use href="#i-next"/></svg>
    </button>
  </div>
  <div id="ruleBox" hidden>
      <small id="roomTitle">Room rules</small>
      <div id="format" class="group">
        <button data-len="1000">1 km</button><button data-len="3000">3 km</button>
        <button data-len="0">Last car</button><button data-len="-1">Drift</button>
        <button data-len="-4">Downhill</button>
        <button data-len="-2">Highway</button><button data-len="-3">Tandem</button><button data-len="-5">3D City</button>
      </div>
      <div id="conditions">
        <button id="stage">World <b></b></button>
        <button id="roomWeather" hidden>Weather <b></b></button>
        <button id="roomPhysics" aria-label="Room physics">Handling <b></b></button>
      </div>
      <div id="tandemRules" hidden>
        <button id="pairRoles">Lead <b></b></button>
        <button id="pairChallenge">Run <b></b></button>
      </div>
      <div id="raceRules">
        <button id="lives">Lives <b></b></button>
        <button id="traffic">Traffic <b></b></button>

      </div>
      <p id="ruleHint"></p>
    <button id="startOpen" hidden></button>
  </div>
  <div id="methods" role="group" aria-label="Connect a friend">
    <button id="methodLan" data-method="lan"><svg viewBox="0 0 24 24"><path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r="1"/></svg>Wi-Fi LAN</button>
    <button id="methodCode" data-method="code">Short code</button>
    <button id="pairMode" data-method="qr">Hotspot QR</button>
  </div>
  <p id="partyRecordsNotice" hidden>Global scores are public, even in named rooms. A leading run can share its route.</p>
  <div id="lanPanel" hidden>
    <div id="lanControls">
      <div><button id="lanRefresh" aria-label="Refresh nearby rooms"><svg viewBox="0 0 24 24"><path d="M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-15-3m-1 5a8 8 0 0 0 15 3"/></svg></button>
        <span><b id="lanState" role="status"></b><small id="lanScope">Auto · Wi-Fi and extenders</small></span></div>
      <button id="lanHost" class="primary">Create LAN</button>
    </div>
    <details id="homeGroup">
      <summary>Two routers? <b>Use a shared group</b></summary>
      <p>Auto tries both routers first. Still missing a friend? Set the same group on both devices once. Anyone with the name can see open rides. Use a unique name, never a Wi-Fi password.</p>
      <div><input id="homeWord" aria-label="LAN group" placeholder="Group name" maxlength="16" spellcheck="false" autocorrect="off" autocomplete="off" autocapitalize="characters" enterkeyhint="go">
        <button id="homeSave">Use group</button><button id="homeAuto">Auto</button></div>
      <small id="homeNote">3–16 letters or digits · Internet for discovery</small>
    </details>
    <div id="nearbyRooms" aria-label="Nearby rooms"></div>
    <div id="friendList"></div>
  </div>
  </div>
  <div id="extraJoin" hidden><span></span><button id="declineGuest">Decline</button><button id="acceptGuest" class="primary">Accept</button></div>
  <div id="crewList" hidden></div>
  <div id="connectInfo"><p id="network" role="status"></p><span id="readyState" hidden role="status"></span></div>
  <footer id="pairActions">
    <input id="shortCode" type="text" aria-label="Room code" placeholder="Code · ZXC" spellcheck="false" autocorrect="off" autocomplete="off" enterkeyhint="go" autocapitalize="characters">
    <button id="joinRoom">Join room</button><button id="hostRoom" class="primary">Create room</button>
  </footer>
  <details id="partyLaunch" hidden><summary>Party · Start together</summary><p>Anyone in this lobby can launch a shared drive.</p><div></div></details>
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
  <button id="waitingProfile">Lobby &amp; friends</button>
  <footer><button id="lanCancel">Back</button><button id="lanQR">Hotspot QR</button></footer>
</div>
<div id="quickWait" hidden>
  <small id="roomState" role="status">Creating room…</small>
  <output id="invite"></output>
  <p id="inviteInfo">Keep this window open.</p>
  <footer><button id="abortLink">Back</button><button id="qrInstead">Hotspot QR</button></footer>
</div>`

export function online(saved,{save,changeCar,openGarage,launch,stop,live,rideOffline,onPhysics,activeRace,exit,finish,teamFinish,passFinish,recordChange,arrived,horn,pause,unlock,available,notify,ghost,friends,crewProfile,warmCity=()=>true,networkChanged=()=>{},paired=()=>{}}){
  document.documentElement.style.setProperty('--portrait','url("'+new URL('./zxc.webp',document.baseURI).href+'")')
  const room=document.createElement('section')
  room.id='room'
  room.className='panel'
  room.hidden=true
  room.setAttribute('role','dialog')
  room.setAttribute('aria-label','Online')
  room.innerHTML=markup
  get('veil').append(room)
  let storage
  try{storage=localStorage}catch{}
  const records=createRecords(saved,save,storage,notify)
  const crew=new Crew(records)
  friends.roster(id=>[...crew.members.values()].some(entry=>entry.id===id))
  const nick=get('nick')
  const code=get('shortCode')
  const world=()=>saved.quickMode==='global'
  const groupKey=()=>world()?'globalGroup':'lanGroup'
  const network=()=>world()?'Global':'LAN'
  let method=navigator.onLine===false?'qr':'lan'
  get('methodLan').setAttribute('aria-pressed',String(method==='lan'))
  let discovery=null,invited=null,inviteTimer
  const nearbyCards=new Map()
  nick.value=saved.nick||'Driver '+String(random()%900+100)
  let peer=null,friend=null,host=true,clean=null,ready=false,match=null,inside=false
  let friendCaps={}
  const preferences=()=>matchRules({abyss:saved.abyss,physics:saved.handling,...saved.rules})
  let rules=preferences()
  let timer
  const probes=new RoomProbes(),pings=probes.samples,badge=get('ridePing')
  const lagValue=badge.querySelector('b'),lagRoute=badge.querySelector('small')
  const latency=(seat,now=performance.now())=>posePeerRtt(pings,seat,host,now)
  const motionLatency=(seat,now)=>cityMotionRtt(pings,seat,host,now)
  const primaryLatency=()=>latency(host?(peer?.primary??1):0)
  const lag=(now=performance.now())=>readRoomLatency(peer,friend,open?.host,host,pings,now)
  let nextLag=0
  function drawPing(enabled){
    const show=!!(enabled&&peer&&(open||peer.connected&&friend))
    if(badge.hidden===show)badge.hidden=!show
    if(!show)return
    const now=performance.now()
    if(now<nextLag)return
    nextLag=now+350
    const socialButton=get('rideSocial')
    const parent=open&&!socialButton.hidden?socialButton:get('hud')
    if(badge.parentElement!==parent)parent.append(badge)
    if(open&&friend)social.drivers(1+(activeRace().localRiders?.length??1))
    if(world()&&open?.host&&!friend)social.connected(peer.hasHub)
    const {ms,target,sampled,total}=lag(now),lost=!!friend&&now-lastRx>6000
    const partial=target==='max'&&sampled>0&&sampled<total
    const quiet=target==='max'?probes.quiet(peer.seats,now):0
    const quality=lost||ms>175?'bad':quiet||ms>85?'fair':ms===null||partial?'pending':'good'
    const value=lost?'…':ms===null?'—':ms+' ms'
    const route=target==='hub'?'Server':target==='max'?'Max':target==='peer'?'Peer':target==='host'?'Host':'Wait'
    const pingLabel=quiet?route+' · '+quiet+' quiet':partial?route+' '+sampled+'/'+total:route
    const description=lost?'Connection interrupted':!friend?peer.hasHub?'Room server round trip':'Waiting for another driver':
      target==='max'?(partial?'Fresh RTT for '+sampled+' of '+total+' drivers':'Slowest recently measured driver round trip'):peer.path==='bridge'?'Player round trip via bridge':'Direct player round trip'
    const title=quiet?description+' · No traffic from '+quiet+' of '+total+' drivers for over 6 seconds':description
    if(badge.dataset.quality!==quality)badge.dataset.quality=quality
    if(badge.dataset.target!==target)badge.dataset.target=target
    if(lagValue.textContent!==value)lagValue.textContent=value
    if(lagRoute.textContent!==pingLabel)lagRoute.textContent=pingLabel
    if(badge.title!==title)badge.title=title
  }
  let revision=0,lastRx=0,rulesReceived=false
  const preparation=roomAttempt()
  const ruleDelivery=lobbyRules(()=>host&&!match&&!open?peer:null)
  const send=message=>peer?.send(message)===true
  const spread=m=>host&&peer?.multi?peer.broadcast(m):send(m)
  const privateSend=seat=>m=>peer?.sendTo(seat,m)===true
  const away=awayDelivery(()=>match,except=>{
    const link=peer
    if(!link)return []
    if(host&&link.multi){
      return link.seats.filter(seat=>seat!==except)
        .map(seat=>packet=>peer===link&&link.sendTo(seat,packet))
    }
    return except===undefined?[packet=>peer===link&&link.send(packet)]:[]
  })
  const vinyl=new PrintLink((seat,m)=>host&&peer?.multi?peer.sendTo(seat,m):send(m))
  const me=()=>localDriverProfile(saved,nick.value)
  let open=null
  const quickText=['Teleport to me','Follow me','Wait here','Nice drift!']
  const chat=document.createElement('button')
  chat.id='quickChat'
  chat.hidden=true
  const bubble=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
  chat.innerHTML=bubble('M5 4h14l2 2v10l-2 2h-7l-6 4v-4H5l-2-2V6z M8 11h.2 M12 11h.2 M16 11h.2')
  chat.setAttribute('aria-expanded','false')
  chat.setAttribute('aria-controls','quickPhrases')
  chat.setAttribute('aria-label','Quick chat')
  const chatPanel=document.createElement('div')
  chatPanel.id='quickPhrases'
  chatPanel.hidden=true
  chatPanel.setAttribute('role','group')
  chatPanel.setAttribute('aria-label','Quick chat')
  const icons=[
    'M12 2v5 M12 17v5 M2 12h5 M17 12h5 M12 4a8 8 0 1 1-.01 0 M10 12l2-2 2 2-2 2z',
    'M12 3 3 21l9-5 9 5z M12 9v7',
    'M12 3a9 9 0 1 0 .01 0 M9 9v6 M15 9v6',
    'M4 13c-3-7 5-12 8-5 4-7 11-2 8 5l-8 7z',
    'M4 5h16v12H9l-5 4z M8 9h8 M8 13h5'
  ]
  function closeChat(){
    chatPanel.hidden=true
    chat.setAttribute('aria-expanded','false')
  }
  document.addEventListener('pointerdown',e=>{
    if(!chatPanel.hidden&&!chatPanel.contains(e.target)&&!chat.contains(e.target))closeChat()
  },true)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!chatPanel.hidden){
      closeChat()
      e.stopImmediatePropagation()
      chat.focus({preventScroll:true})
    }
  },true)
  get('hud').append(chat,chatPanel)
  const custom=document.createElement('input')
  custom.maxLength=60
  custom.placeholder='Custom quick message'
  custom.value=typeof saved.phrase==='string'?saved.phrase.slice(0,60):''
  custom.onchange=()=>{saved.phrase=custom.value.trim();save()}
  const field=document.createElement('label')
  field.id='quickMessage'
  field.textContent='Quick chat '
  field.append(custom)
  get('weatherOptions').after(field)
  let nextChat=0
  const received=new Map()
  chat.onclick=()=>{
    if(!chatPanel.hidden)return closeChat()
    chatPanel.hidden=false
    chat.setAttribute('aria-expanded','true')
    chatPanel.innerHTML='<header><b>Quick chat</b><button type="button" id="chatCrew"></button></header>'
    const crewButton=get('chatCrew')
    crewButton.textContent='Lobby · '+((match?.drivers?.length??1)+1)+' ›'
    crewButton.onclick=()=>{closeChat();crewProfile()}
    const phrases=[...quickText]
    if(match?.openLAN&&friends.mutual&&saved.phrase)phrases.push(saved.phrase)
    for(const [index,text] of phrases.entries()){
      const button=document.createElement('button')
      button.innerHTML=bubble(icons[index])
      button.append(document.createTextNode(text))
      button.onclick=()=>{
        closeChat()
        if(!match||performance.now()<nextChat)return
        nextChat=performance.now()+900
        if(index<4)spread({type:'quickSay',id:match.id,index})
        else if(!social.post(text))return
        notify('You · '+text)
      }
      chatPanel.append(button)
    }
  }
  const social=installSocialRide({
    friends,notify,send:data=>!!match?.openLAN&&send({type:'social',id:match.id,data}),
    challenge(length){
      if(!host||!match?.openLAN||![-4,-1,1000,3000].includes(length))return
      stop()
      edit({length})
      notify('Duel agreed · Check the rules, then Ready.')
    },
    lobby:stop,leave:()=>close()
  })
  function endOpen(){
    if(!open)return
    match?.passenger?.clear()
    open=null
    social.reset()
  }
  function setupConvoy(game){
    game.convoy=convoy(game,{send,spread,current:activeRace,notify,horn,arrived,
      direct:(seat,data)=>peer?.multi?privateSend(seat)(data):send(data)})
  }
  function connectRide(start){
    finishQuick()
    if(rules.length===-5){
      if(activeRace().city)activeRace().retryCount=0
      const game=new CityMatch(open.id,rules,host,friend,0,peer,crew.members,true,latency,horn,motionLatency)
      game.passenger=new PassengerLink(game,activeRace,vinyl)
      game.trusted=()=>friends.mutual
      if(host&&!send(introduction(open.id,activeRace())))return close('Could not sync this city.')
      match=game
      live(open,game,start)
      notify(friend.nick+' joined Chertogi Goroda')
      return
    }
    const game=new Duel(open.id,rules,host,friend,0,send,()=>{},primaryLatency)
    if(rules.length===-4)game.drift=true
    game.openLAN=true
    game.seat=host?0:1
    game.remoteSeat=host?1:0
    game.drivers=[game]
    game.extras=[]
    game.passenger=new PassengerLink(game,activeRace,vinyl)
    if(game.arcade)setupConvoy(game)
    if(host&&!send(liveSnapshot(open.id,activeRace())))return close('Could not sync this ride.')
    match=game
    live(open,game,start)
    notify(friend.nick+' joined · Open the ride panel for duels')
  }
  // Release only the departed guest. The owner keeps driving on the
  // same timeline and the newly vacant seat becomes discoverable again.
  function vacant(){
    clearInterval(timer)
    nextLag=0
    probes.clear()
    badge.hidden=true
    match?.passenger?.clear()
    friend=match=null
    away.cancel()
    friendCaps={}
    records.reset()
    crew.clear()
    vinyl.clear()
    ghost.disconnect()
    friends.unpair()
    paired(false)
    ready=false
    social.reset()
    live(open,null)
    notify('Guest left · Your ride is open')
  }
  function sendProfile(){
    const self=me()
    vinyl.local(self)
    const data={type:'profile',pause:pauseVersion,sky:weatherVersion,city:cityProtocol,drive:handlingProtocol,tandem:tandemProtocol,descent:descentVersion,fleet:models.length,arcade:true,friends:true,driverId:records.id,data:self}
    if(host&&peer?.multi){
      for(const seat of peer.seats)peer.sendTo(seat,{...data,friends:seat===peer.primary})
      peer.refreshPreview()
    }else send(data)
  }
  function ruleSync(){
    crew.reset()
    ready=false
    const packet={type:'rules',data:rules,revision:++revision}
    if(open)spread(packet)
    else ruleDelivery.send(packet)
    crew.write(peer)
    peer?.refreshPreview?.()
  }
  function extraRequest(data){
    const row=get('extraJoin')
    row.hidden=!data
    if(!data)return
    statsOpen(false)
    row.querySelector('span').textContent=profile(data).nick+' wants to join'
    row.scrollIntoView({block:'nearest'})
  }
  function joined(seat,driver){
    probes.drop(seat)
    probes.heard(seat,performance.now())
    crew.add(seat,driver,peer.primary)
    sendProfile()
    ruleSync()
    draw()
  }
  function left(seat,primary){
    probes.drop(seat)
    const promoted=seat===crew.primary
    if(preparation.id!==null)standDown()
    if(match){
      spread({type:'lobby',id:match.id})
      records.leaveRide()
      match=null
      away.cancel()
      stop()
    }
    crew.members.get(seat)?.book?.reset()
    crew.members.delete(seat)
    vinyl.driver(seat,null)
    friends.refresh()
    if(promoted){
      const entry=crew.members.get(primary)
      if(!entry){close('Room closed.');return}
      friends.unpair()
      ghost.disconnect()
      entry.book.reset()
      entry.book=records
      friend=entry.who
      friendCaps=entry.caps??{}
      crew.primary=primary
      records.connect(entry.id,friend.nick,send)
      friends.pair(entry.id,friend.nick,send)
      ghost.connect(entry.id,friend,send)
    }
    peer.setLobby(true)
    sendProfile()
    ruleSync()
    draw()
  }
  function statsOpen(open){
    get('duoStats').hidden=!open
    get('roomSetup').hidden=open
    get('statsToggle').setAttribute('aria-expanded',String(open))
    get('statsToggle').querySelector('span').textContent=open?'Back':records.totals().rating+' MMR'
    if(open)showRecords(get('duoStats'),records)
  }
  function receiveHistory(book,packet){
    // Each admitted seat shares the same ledger. Update its visible view
    // on actual sync, including extra guests, independently of latency.
    if(book?.receive(packet)&&inside&&!match)statsOpen(!get('duoStats').hidden)
  }
  get('statsToggle').onclick=()=>{
    statsOpen(get('duoStats').hidden)
    room.scrollTop=0
  }
  const compatibleDrive=()=>friendCaps.handles&&(!host||[...crew.members.values()].every(item=>item.caps?.handles===true))
  const needsDrive=()=>!!rules.physics&&(rules.physics==='sport'||rules.physics!==driveOptions(rules.length)[0])
  const sharedSky=()=>!rules.weather||friendCaps.sky&&(!host||[...crew.members.values()].every(item=>item.caps?.sky))
  const sharedPause=()=>friendCaps.ghostPause&&(!host||[...crew.members.values()].every(item=>item.caps?.ghostPause))
  const needsFleet=()=>!!friend&&incompatibleMountainFleet(rules.length,!!open,saved.variant,friendCaps.fleet)
  const incompatible=()=>!!friend&&(needsFleet()||!sharedPause()||!sharedSky()||rules.length===-5&&(!friendCaps.city||host&&[...crew.members.values()].some(e=>!e.caps?.city))||needsDrive()&&!compatibleDrive()||(rules.length===-2&&!friendCaps.arcade)||(rules.length===-3&&!friendCaps.tandem)||(rules.length===-4&&!friendCaps.descent))
  const versionHint=()=>needsFleet()?'Update the other game or choose an earlier car for this mountain match.':!sharedPause()?'Update all games for Ghost pause.':!sharedSky()?'Update all games for shared weather.':rules.length===-5?'Update all games for Chertogi Goroda.':needsDrive()&&!compatibleDrive()?'Update all games for shared physics.':rules.length===-4?'Update both games for Downhill.':rules.length===-3?'Update both games for Tandem.':updateArcade
  function paintCard(el,who){
    const rim=rims[who.rim]
    el.style.setProperty('--coat',hex(paintOf(who)))
    el.style.setProperty('--alloy',hex(rim[1]))
    el.querySelector('strong').textContent=el.id==='roomCar'?'Garage · '+models[who.variant][0]:who.nick+' · '+heroes[who.hero]
    el.querySelector('span').textContent=(el.id==='roomCar'?'':models[who.variant][0]+' · ')+paintLabel(who)+' · '+rim[0]+(who.stripe?' · Stripes':'')+(who.plate?' · '+who.plate:'')
  }
  const connectionStatus=get('network')
  function status(msg){
    if(connectionStatus.textContent!==msg)connectionStatus.textContent=msg
  }
  function drawConnectedStatus(now){
    const group=crew.members.size>1,city=rules.length===-5,arcade=rules.length===-2
    const hint=group?(host?((city?'3D City · ':'Free Roam · ')+(crew.members.size+1)+'/4'):'Host · '+friend.nick):host?(ready?friend.nick+' ready':'Waiting for '+friend.nick):
      ready?'You are ready':arcade?'Tap Ready to ride':'Tap Ready to race'
    const {ms,target,sampled,total}=lag(now)
    const coverage=target==='max'&&sampled>0&&sampled<total?' ('+sampled+'/'+total+')':''
    status((method==='lan'?network()+' · ':'Connected · ')+(ms===null?'':(target==='max'?'Max ':target==='host'?'Host ':'Peer ')+ms+' ms'+coverage+' · ')+hint)
  }
  function togglePanel(button,panel){
    panel.hidden=!panel.hidden
    button.setAttribute('aria-expanded',String(!panel.hidden))
    if(!panel.hidden){
      panel.scrollIntoView({block:'nearest'})
      const other=button===get('ruleToggle')?get('driverToggle'):get('ruleToggle')
      if(!friend){
        other.setAttribute('aria-expanded','false')
        get(other.getAttribute('aria-controls')).hidden=true
      }
    }
  }
  get('driverToggle').onclick=()=>togglePanel(get('driverToggle'),get('driverEditor'))
  get('ruleToggle').onclick=()=>togglePanel(get('ruleToggle'),get('ruleBox'))
  function draw(){
    const self=me()
    get('driverToggle').querySelector('i').className='pilot p'+self.hero
    get('driverToggle').querySelector('b').textContent=models[self.variant][0]
    statsOpen(!get('duoStats').hidden)
    for(const b of get('heroes').children)b.setAttribute('aria-pressed',String(+b.dataset.hero===self.hero))
    paintCard(get('roomCar'),self)
    const connected=!!friend
    get('opponent').hidden=!connected
    if(connected){
      get('opponent').querySelector('i').className='pilot p'+friend.hero
      paintCard(get('opponent'),friend)
    }
    const drift=rules.length===-1,arcade=rules.length===-2,tandem=rules.length===-3
    const versus=rules.length===-4,pass=tandem||versus,city=rules.length===-5
    const slope=rules.direction===-1?'Uphill':'Downhill'
    const locked=!host||preparation.id!==null
    get('roomMode').hidden=!connected
    get('ruleToggle').hidden=connected
    get('ruleBox').hidden=!connected&&get('ruleToggle').getAttribute('aria-expanded')!=='true'
    get('roomMode').textContent=city?'3D City':versus?slope:tandem?'Tandem':arcade?'Free Roam':'1 vs 1'
    get('raceRules').hidden=drift||pass||city
    get('tandemRules').hidden=!pass
    get('pairRoles').hidden=versus
    if(pass){
      get('pairRoles').querySelector('b').textContent=host===rules.hostLead?'You':friend?.nick||'Guest'
      get('pairChallenge').querySelector('b').textContent=rules.challenge?(versus?'Duel':'Challenge'):'Practice'
    }
    get('ruleBox').inert=locked
    get('roomTitle').textContent=connected?(host?'Your rules':'Host rules'):'Room rules'
    const group=crew.members.size>1
    for(const b of get('format').children){
      b.setAttribute('aria-pressed',String(rules.length===+b.dataset.len))
      b.disabled=group&&!freeHandling(+b.dataset.len)
      if(b.dataset.len==='-4')b.textContent=versus?slope:'Downhill'
    }
    get('stage').disabled=city
    get('stage').hidden=city
    get('roomWeather').hidden=!arcade&&!city
    get('roomWeather').disabled=locked
    get('roomWeather').querySelector('b').textContent=weatherName(rules.weather)
    get('stage').firstChild.textContent=city?'Map ':pass?'Touge ':'World '
    get('stage').querySelector('b').textContent=city?'Chertogi':pass?(rules.pass?passes[rules.pass][0]+' · '+slope:slope):worldName(rules.abyss)
    const physics=rules.physics??driveOptions(rules.length)[0]
    get('roomPhysics').querySelector('b').textContent=driveLabel(physics)
    get('roomPhysics').disabled=locked
    const format=get('format').querySelector('[aria-pressed=true]').textContent
    get('ruleToggle').querySelector('b').textContent=format+' · '+driveLabel(physics)
    get('startOpen').hidden=connected||method!=='lan'||!(arcade||city||drift||versus&&rules.direction===1)
    get('startOpen').textContent='Open '+(drift?'Free Drift':format)+' now · 1 guest can join'
    get('lives').hidden=arcade
    get('lives').querySelector('b').textContent=arcade?'':rules.lives===3?'3':'1'
    const traffic=get('traffic')
    traffic.querySelector('b').textContent=rules.traffic?'On':'Off'
    traffic.setAttribute('aria-pressed',String(rules.traffic))
    traffic.disabled=locked||!rules.length
    get('ruleHint').textContent=incompatible()?versionHint():
      city?'Chertogi Goroda · Up to 4 drivers · Live contact.':
      versus?(rules.challenge?'2.4 km · Fastest time wins. +2 s per rail hit.':'Endless mountain runs together · No MMR.'):
      tandem?(rules.challenge?'2.4 km or 6 min · Local team score · No MMR.':'Endless practice · Match slides 5–24 m apart.')+(host?' Tap Lead to swap.':' Host sets roles.'):
      arcade?'Tap Meet while parked. Active cars always make contact.':
      drift?'Switchback · One lap. Most drift points wins. Wall hits break your chain.':
      (rules.length?'First across the line wins.':'Last car · Outdistance your friend.')+' Watch for contact.'
    if(!incompatible())get('ruleHint').textContent+=' '+(physics==='personal'?'Each driver chooses in Pause.':'Stock '+driveLabel(physics)+' for everyone.')
    get('methods').hidden=connected
    const lan=method==='lan'
    get('methodLan').lastChild.textContent=world()?'Global':'Wi-Fi LAN'
    get('lanHost').textContent=world()?'Create room':'Create LAN'
    get('lanLabel').textContent=world()?'Global online':'Wi-Fi LAN'
    for(const b of get('methods').children)b.setAttribute('aria-pressed',String(method===b.dataset.method))
    get('partyRecordsNotice').hidden=!world()
    get('lanPanel').hidden=connected||!lan
    get('pairActions').hidden=connected||lan
    get('connectInfo').hidden=!connected&&lan
    code.hidden=method!=='code'
    get('matchActions').hidden=!connected
    get('partyLaunch').hidden=!connected||!!open||preparation.id!==null
    for(const b of get('partyLaunch').querySelectorAll('button'))b.disabled=group&&!freeHandling(+b.dataset.len)
    get('readyState').hidden=!connected
    crew.paint(get('crewList'))
    const n=group?crew.approved.size:Number(ready)
    get('readyState').textContent='Ready '+n+'/'+(group?crew.members.size:1)
    get('readyState').classList.toggle('live',n>0)
    get('readyRace').classList.toggle('live',n>0)
    get('readyRace').disabled=preparation.id!==null||(host?!ready:!rulesReceived)||incompatible()
    const action=city?'Enter city':versus?'Start '+slope:tandem?'Start tandem':arcade?'Start ride':'Start duel'
    get('readyRace').textContent=preparation.id!==null?'Syncing…':host?(ready?action:'Waiting…'):ready?'Unready':'Ready'
    get('carBack').disabled=get('carForward').disabled=get('roomCar').disabled=nick.disabled=get('heroes').inert=preparation.id!==null||ready&&!host
    if(connected)drawConnectedStatus()
    else if(!lan)status(method==='code'?'Pick a shared code or leave it blank to create one. Uses PeerJS online.':'Same Wi-Fi or hotspot. Exchange two QR codes without a room service.')
    ghost.room(connected,!get('duoStats').hidden)
  }
  function update(){
    saved.nick=nick.value
    save()
    if(friend)sendProfile()
    draw()
  }
  function edit(data){
    if(!host||match||preparation.id!==null||crew.members.size>1&&data.length!=null&&!freeHandling(data.length))return
    if(data.length===-2&&friend&&!friendCaps.arcade){notify(updateArcade);return}
    if(data.length===-3 && friend&&!friendCaps.tandem){notify('Update both games for Tandem.');return}
    if(data.length===-4&&friend&&!friendCaps.descent){notify('Update both games for Downhill.');return}
    const changed=data.length!=null&&data.length!==rules.length
    const base=(mountainMode(rules.length)||rules.length===-5)&&changed?{abyss:saved.abyss}:rules
    const physics=changed?handlingFor(saved,data.length):base.physics??saved.handling
    const weather=changed?(freeHandling(data.length)?saved.weather:undefined):base.weather
    rules=matchRules({...base,physics,weather,...data})
    if(rules.length===0)rules.traffic=true
    saved.rules=rules
    save()
    ruleSync()
    draw()
  }
  function setHandling(preset){
    rules={...rules,physics:preset}
    if(open)open.rules=rules
    if(match){
      match.rules=rules
      for(const driver of match.extras??[])driver.rules=rules
    }
    if(host){
      if(!open){saved.rules=rules;save()}
      peer?.refreshPreview?.()
    }
    onPhysics(preset)
    notify(driveLabel(preset)+' · Room physics')
  }
  function canSwitch(value){
    return (open||match)&&(freeHandling(rules.length)||open)&&(!match||(host?match.localAway:match.away))&&
      rules.physics!=='personal'&&value!=='personal'&&driveOptions(rules.length).includes(value)
  }
  function switchHandling(value){
    if(!host||!canSwitch(value))return
    if(friend&&!compatibleDrive()){notify('Update all games for shared physics.');return}
    if(match&&!away.flushLocalPause(match)){
      notify('Syncing your pause. Try the handling change again.')
      return
    }
    const next=revision+1
    if(match&&!spread({type:'handling',id:match.id,value,revision:next})){
      close('Connection lost while syncing physics.')
      return
    }
    revision=next
    setHandling(value)
  }
  function clearInvite(expected=invited){
    if(invited!==expected)return false
    invited=null
    clearTimeout(inviteTimer)
    inviteTimer=undefined
    return true
  }
  function stopSearch(){
    const scan=discovery
    discovery=null
    scan?.close()
    for(const row of nearbyCards.values())row.button.onclick=null
    nearbyCards.clear()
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
  let retryCity=null,pageHidden=false,suspended=document.hidden,disposed=false
  vinyl.park(suspended)
  const roomHidden=()=>disposed||pageHidden||document.hidden
  function clearCityRetry(){
    const retry=retryCity
    retryCity=null
    if(retry)clearTimeout(retry.timer)
  }
  function rejoinCity(){
    const game=activeRace()
    if(roomHidden()||peer||quick||inside||!game.city||!game.openLAN?.instant||open!==game.openLAN||
       !world()||!available()||!navigator.onLine)return
    clearCityRetry()
    findRide(-5)
  }
  window.addEventListener('online',rejoinCity)
  function close(reason,restart=true,returnHome=false){
    clearCityRetry()
    const interrupted=quick
    const city=activeRace()
    const recover=!!reason&&world()&&city.city&&city.openLAN?.instant&&(open||interrupted)&&!inside
    preparation.cancel()
    const link=peer
    finishQuick()
    peer=null
    stopSearch()
    clearInterval(timer)
    revision=0
    rulesReceived=false
    ruleDelivery.cancel()
    teardown()
    link?.close()
    const inGame=!!match||!!open
    const continueSolo=!!reason&&open?.host&&!match&&activeRace().openLAN===open
    endOpen()
    ghost.disconnect()
    friends.unpair()
    clearInvite()
    records.reset()
    crew.clear()
    vinyl.clear()
    extraRequest(null)
    match?.passenger?.clear()
    friend=match=null
    away.cancel()
    friendCaps={}
    paired(false)
    statsOpen(false)
    ready=false
    host=true
    nextLag=0
    probes.clear()
    badge.hidden=true
    rules=preferences()
    draw()
    if(interrupted?.length===-5&&!recover&&reason){rideOffline();return}
    if(recover){
      city.match=null
      city.openLAN.host=true
      open=city.openLAN
      const delay=Math.min(30000,800*2**Math.min(5,city.retryCount||0))
      city.retryCount=(city.retryCount||0)+1
      notify('Global · Reconnecting')
      const ride=city.openLAN
      const retry=retryCity={}
      retry.timer=setTimeout(()=>{
        // A scheduled retry belongs to this exact drive, not whichever
        // open City happens to be active by the time the browser wakes up.
        if(retryCity!==retry)return
        retryCity=null
        if(activeRace()===city&&open===ride&&city.openLAN===ride)rejoinCity()
      },delay)
      return
    }
    if(interrupted){
      if(reason&&available())driveOffline(interrupted.length)
      return
    }
    if(continueSolo){
      rideOffline()
      return
    }
    if(inGame&&!returnHome){
      stop()
      if(reason)notify(reason)
    }
    if(method==='lan'&&inside){
      if(reason)nearbyStatus(reason)
      else if(restart)search()
    }else if(reason)status(reason)
  }
  function leave(){
    if(ghost.back())return
    if(!get('duoStats').hidden){statsOpen(false);return}
    if(clean){close();return}
    close(null,false)
    exit()
  }
  function startMatch(id,at){
    if(!friend||match||needsFleet())return
    ruleDelivery.cancel()
    preparation.cancel()
    ready=false
    extraRequest(null)
    statsOpen(false)
    if(rules.length===-5){
      match=new CityMatch(id,rules,host,friend,performance.now(),peer,crew.members,false,latency,horn,motionLatency)
      launch(match)
      return
    }
    if(rules.length===-3||rules.length===-4){
      match=new MountainMatch(id,rules,host,friend,at,send,game=>{
        if(game.tandem)teamFinish(game)
        else{
          const {local,remote,winner}=game.result
          passFinish(game,local.finished||remote.finished?records.finish(winner):null)
        }
      },primaryLatency)
      launch(match)
      return
    }
    match=new Duel(id,rules,host,friend,at,m=>m.type==='state'?spread(m):send(m),(winner,mine,other)=>{
      finish(winner,mine,other,records.finish(winner))
    },primaryLatency)
    if(match.arcade){
      records.startRide()
      match.records=records
      crew.attach(match,peer)
      setupConvoy(match)
    }
    launch(match)
  }
  function standDown(notifyPeer=true){
    const id=preparation.id
    const link=peer,wasHost=host,wasReady=ready,at=revision
    preparation.cancel()
    if(!friend||match)return
    ready=false
    const generation=preparation.generation
    const belongs=()=>peer===link&&host===wasHost&&revision===at&&!match&&
      preparation.generation===generation
    if(notifyPeer){
      if(id!==null)spread({type:'cancel',id})
      else if(!wasHost&&wasReady)send({type:'ready',yes:false,revision:at})
    }
    if(!belongs())return
    if(wasHost){
      crew.reset()
      crew.write(link)
      if(!belongs())return
      link?.setLobby?.(true)
    }
    if(belongs())draw()
  }
  function ownsPreparation(ticket){
    return preparation.owns(ticket)&&peer===ticket.link&&host===ticket.host&&revision===ticket.revision
  }
  function reservePreparation(id){
    return preparation.reserve(id,rules.length===-5?20000:5500,ticket=>{
      if(ownsPreparation(ticket))standDown()
    },{link:peer,host,revision})
  }
  function launchPrepared(ticket){
    if(!host||!ownsPreparation(ticket)||!ready||!preparation.ready||!crew.ack.size)return
    if(peer?.multi&&!peer.seats.every(s=>crew.ack.has(s)))return
    if(needsFleet()){standDown();return}
    if(!preparation.claimStart(ticket))return
    const {id}=ticket
    const at=performance.now()+(rules.length===-5?0:3000)
    const sent=inside&&available()&&spread({type:'start',id,at})
    // A transport close can re-enter left()/standDown() inside spread().
    if(!ownsPreparation(ticket)||preparation.phase!=='starting')return
    if(sent)startMatch(id,at)
    else standDown()
  }
  function waitForPeer(ticket){
    if(!ownsPreparation(ticket))return
    draw()
    // Both sides stream the city while still in the lobby. In particular,
    // a fast guest must never start driving while a cold host compiles it.
    preparation.warm(ticket,()=>{
      if(!ownsPreparation(ticket))return false
      if(!ready||match||!inside||!available()){standDown();return false}
      const cityReady=rules.length!==-5||warmCity(6)
      if(cityReady===null){standDown();return false}
      if(!cityReady){
        status('Preparing streets…')
        return false
      }
      return true
    },()=>{
      if(!ownsPreparation(ticket))return
      if(host)launchPrepared(ticket)
      else if(!preparation.acknowledge(ticket,()=>send({type:'ack',id:ticket.id}))&&ownsPreparation(ticket))standDown()
    })
  }
  function prepareHostedRound(party){
    const ticket=reservePreparation(random())
    if(!ticket)return
    crew.ack.clear()
    ticket.link?.setLobby?.(false)
    if(!ownsPreparation(ticket))return
    const sent=spread({type:'prepare',...party&&{party:true},id:ticket.id,revision:ticket.revision})
    if(!ownsPreparation(ticket))return
    if(sent)waitForPeer(ticket)
    else standDown()
  }
  function receive(m,from=host?1:0){
    const now=performance.now()
    if(now-lastRx>peerSilenceMs)guardRoamReturn(match,activeRace(),now)
    if(host&&peer?.multi)probes.heard(from,now)
    lastRx=now
    const direct=host&&peer?.multi?privateSend(from):send
    if(m.type==='print'){vinyl.receive(m,host?from:0,host,lastRx);return}
    if(m.type==='ping'){if(Number.isFinite(m.t))direct({type:'pong',t:m.t,clock:performance.now()});return}
    if(!host&&m.type==='crew'&&!match&&peer?.multi){
      crew.read(m.list)
      for(let seat=1;seat<=3;seat++)vinyl.driver(seat,peer.seat===seat?null:crew.members.get(seat)?.who,0)
      // Lobby approval is distinct from consent already held by this
      // preparation (including Party Start's auto-ready path).
      if(!ownsPreparation(preparation.current))ready=crew.approved.has(peer.seat)
      draw()
      return
    }
    if(m.type==='pong'){
      const sample=probes.reply(from,m.t,m.clock,now)
      if(!sample)return
      // Only the latency label depends on this clock. Don't recreate the
      // lobby, or overwrite the preparation's progress message, on a pong.
      if(inside&&!match&&friend&&preparation.id===null)drawConnectedStatus(now)
      return
    }
    if(m.type==='profile'&&!match){
      // Keep gameplay capabilities with their seat. Promotion after a
      // departure changes the whole set, even when a legacy field is absent.
      const caps={fleet:m.fleet,ghostPause:m.pause===pauseVersion,handles:m.drive===handlingProtocol,
        sky:m.sky===weatherVersion,city:m.city===cityProtocol,arcade:m.arcade===true,
        descent:m.descent===descentVersion,tandem:m.tandem===tandemProtocol}
      vinyl.driver(host?from:0,m.data)
      if(host&&peer?.multi){
        crew.add(from,m.data,peer.primary)
        const entry=crew.members.get(from)
        entry.id=m.driverId
        if(from!==peer.primary)friends.refresh()
        entry.caps=caps
        crew.write(peer)
        if(from!==peer.primary){
          entry.book.connect(m.driverId,entry.who.nick,direct)
          draw()
          return
        }
      }
      friend=profile(m.data)
      friendCaps=caps
      records.connect(m.driverId,friend.nick,send)
      friends.pair(m.friends?m.driverId:null,friend.nick,send)
      if(!open&&m.friends!==false)ghost.connect(m.driverId,friend,send)
      if(host&&open&&!match){
        if(incompatible())return close(versionHint())
        connectRide()
        return
      }
      if(incompatible())standDown()
      else draw()
      return
    }
    if(!friend)return
    if(m.type==='partyLaunch'&&host&&inside&&!match&&!open&&preparation.id===null&&m.revision===revision){
      startParty(m.length)
      return
    }
    if(m.type==='live'&&!host&&open&&!match){
      if(incompatible())return close(versionHint())
      const valid=rules.length===-5?cityAdmission(m,open.id):validSnapshot(m,open.id,rules.physics)
      if(!valid||rules.length!==open.rules.length)return close('This ride has changed. Join again.')
      open.rules=rules
      connectRide(m)
      return
    }
    if(m.type==='quickSay'&&match&&m.id===match.id&&Number.isInteger(m.index)&&quickText[m.index]){
      const seat=host?from:m.via??0
      const driver=match.drivers?.find(d=>d.remoteSeat===seat)
      if(!driver||performance.now()<(received.get(seat)||0))return
      received.set(seat,performance.now()+800)
      notify(driver.friend.nick+' · '+quickText[m.index])
      if(host&&peer.multi)peer.broadcast({type:'quickSay',id:match.id,index:m.index,via:seat},seat)
      return
    }
    if(m.type==='social'&&match?.openLAN&&m.id===match.id){social.receive(m.data);return}
    if(host&&peer?.multi&&from!==peer.primary){
      if(m.type==='duo'&&(!match||match.openLAN)){receiveHistory(crew.members.get(from)?.book,m);return}
      if(m.type==='friends'||m.type==='ghost')return
    }
    if(m.type==='friends'){friends.receive(m);return}
    if(m.type==='ghost'){ghost.receive(m);return}
    if(m.type==='duo'&&(!match||match.openLAN)){
      receiveHistory(records,m)
      return
    }
    if(m.type==='rules'&&!host&&!match&&Number.isSafeInteger(m.revision)&&
       (m.revision>revision||m.revision===revision&&!rulesReceived)){
      rulesReceived=true
      revision=m.revision
      rules=matchRules(m.data)
      preparation.cancel()
      ready=false
      draw()
    }else if(m.type==='ready'&&host&&!match&&revision===m.revision&&!ruleDelivery.waiting(from)){
      if(m.yes===true&&!incompatible())crew.approved.add(from)
      else crew.approved.delete(from)
      ready=peer?.multi?peer.seats.every(s=>crew.approved.has(s)):crew.approved.has(from)
      crew.write(peer)
      if(!ready&&preparation.id!==null)standDown()
      draw()
    }else if(m.type==='cancel'&&!match&&preparation.id!==null&&m.id===preparation.id){
      // A guest cancelling must stop the other seats too. A guest receiving
      // the host's decision only stops locally, without another wire echo.
      standDown(host)
    }else if(m.type==='prepare'&&!host&&!match&&Number.isInteger(m.id)){
      // Do not restart warm-up/deadline on a repeated prepare, or replace
      // a live attempt without a cancellation from its owning room.
      if(preparation.current)return
      // An older host can still offer Party Start. Refuse before its
      // auto-ready path so the player remains free to select another car.
      if(needsFleet()){
        send({type:'cancel',id:m.id})
        standDown()
        return
      }
      if(m.party===true&&rulesReceived&&inside&&!open&&preparation.id===null&&revision===m.revision)ready=true
      if(!rulesReceived||!ready||incompatible()||revision!==m.revision||!inside||!available()){
        send({type:'cancel',id:m.id})
        return
      }
      const ticket=reservePreparation(m.id)
      if(ticket)waitForPeer(ticket)
    }else if(m.type==='ack'&&host&&ready&&m.id===preparation.id&&preparation.id!==null){
      crew.ack.add(from)
      launchPrepared(preparation.current)
    }else if(m.type==='start'&&!host&&!match&&Number.isInteger(m.id)&&Number.isFinite(m.at)){
      const ticket=preparation.current
      if(!ownsPreparation(ticket)||m.id!==ticket.id||preparation.phase!=='awaiting-start'){
        // The host can have committed moments before it sees our CANCEL.
        // Decline that wire round without touching a newer local attempt.
        send({type:'lobby',id:m.id})
        return
      }
      if(!ready||!inside||!available()||needsFleet()){
        send({type:'lobby',id:m.id})
        if(ownsPreparation(ticket))standDown(false)
        return
      }
      if(!preparation.claimStart(ticket))return
      const now=performance.now()
      const delay=probes.startDelay(m.at,now)
      startMatch(m.id,now+delay)
    }else if(m.type==='lobby'&&match&&match.id===m.id){
      endOpen()
      if(host)spread({type:'lobby',id:m.id})
      records.leaveRide()
      crew.reset()
      peer?.setLobby?.(true)
      crew.write(peer)
      match=null
      away.cancel()
      ready=false
      stop()
      draw()
    }else if(match&&m.id===match.id&&!match.finished){
      if(m.type==='passengerHit')return match.passenger?.receiveHit(m.hit)
      if(m.type==='handling'){
        if(!host&&friendCaps.handles&&m.revision===revision+1&&canSwitch(m.value)){
          revision=m.revision
          setHandling(m.value)
        }
        return
      }
      if(m.type==='passBoard'){
        // A notification can only invalidate a local board. There are no
        // client scores or URLs on the wire. The worker remains the source.
        if(!world()||!(match.city?globalPassSuffix('ridgeDown2',m.index)!==null:
          match.rules.length===-4&&isSharedPass(m.index)))return
        const direction=m.direction??1
        if(direction!==1&&direction!==-1)return
        const src=match.city?match.drivers.find(d=>d.remoteSeat===from):match
        if(!src||lastRx<(src.nextBoard??0))return
        src.nextBoard=lastRx+2000
        if(host&&match.extras?.length)peer.broadcast({type:'passBoard',id:match.id,index:m.index,direction},from)
        recordChange?.(m.index,direction)
        return
      }
      if(m.type==='convoy'){match.convoy?.receive(m,from);return}
      if(crew.route(peer,match,m,from))return
      if(m.type==='away')receiveAway(match,m,from,away.send,now)
      else if(match.city)match.receiveCity(m,from,activeRace())
      else match.receive(m)
    }
  }
  function makeLink(Link,extra={}){
    const link=new Link({
      ...extra,
      onMessage:(message,seat)=>{if(link===peer)receive(message,seat)},onClose:reason=>{
        const job=quick
        if(job&&link===job.scan){
          if((peer===link||!peer&&job.joining===link)&&!link.link&&job.retries++<1){
            if(peer===link){peer=null;open=null;host=true}
            scanQuick(job)
          }else close(reason)
        }else if(link===discovery){stopSearch();nearbyStatus(reason)}
        else if(link===peer)close(reason)
      },
      onOpen(){
        if(peer!==link)return
        teardown()
        paired(true)
        sendProfile()
        if(peer!==link||!link.connected)return
        if(host){
          const packet={type:'rules',data:rules,revision}
          if(open)send(packet)
          else ruleDelivery.send(packet)
        }
        // Rules can close the native channel before send returns. Don't
        // seed probes or replace a new room's clock from the retired host.
        if(peer!==link||!link.connected)return
        lastRx=performance.now()
        probes.foreground(lastRx)
        if(host&&link.multi)probes.heard(link.primary,lastRx)
        let warnedAt
        function check(){
          if(link!==peer||!link.connected||timer!==heartbeat)return
          const ping=performance.now()
          const action=peerSilenceAction(ping-lastRx,document.hidden,match,activeRace())
          if(action==='close'){
            close('Connection lost. Check your hotspot and create a new room.')
            return
          }
          if(action==='warn'&&warnedAt!==lastRx){
            warnedAt=lastRx
            notify('Peer connection interrupted · Free roam continues')
          }else if(action==='pause'){
            pause(false)
            notify('Connection interrupted. Waiting for your friend.')
          }
          probes.issue(ping)
          spread({type:'ping',t:ping})
        }
        clearInterval(timer)
        // The first ping can synchronously drop the last guest. Give vacant()
        // ownership of the interval before that send, even on a reusable host.
        const heartbeat=timer=setInterval(check,roomPingIntervalMs)
        check()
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
        if(link!==peer)return
        get('roomState').textContent='Room open · Waiting for a friend'
        get('inviteInfo').textContent='On the other device, enter this code and tap Join room. Only share it with your friend.'
      })
      return
    }
    get('pairArea').hidden=false
    clean=pairing(get('pairArea'),link,host,()=>close())
  }
  function nearbyStatus(message){
    const state=get('lanState')
    if(state.textContent!==message)state.textContent=message
    get('lanPanel').classList.toggle('scanning',!!discovery)
  }
  function showDriver(node,who,description){
    node.querySelector('i').className='pilot p'+who.hero
    node.querySelector('strong').textContent=who.nick
    node.querySelector('span').textContent=description
    node.style.setProperty('--coat',hex(paintOf(who)))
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
    const location=world()?'global':'nearby'
    nearbyStatus(list.length?list.length+' '+location+(list.length===1?' room':' rooms'):world()&&discovery.hasHub?
      (discovery.peer.bridge.rooms.size?'Connecting to rooms…':'Connected · No open rooms'):'Looking for rooms…')
    const container=get('nearbyRooms'),wasEmpty=!container.children.length,owner=discovery
    const liveKeys=new Set(list.map(card=>card.key??card.info))
    for(const [key,row] of nearbyCards)if(!liveKeys.has(key)){
      row.button.onclick=null
      row.button.remove()
      nearbyCards.delete(key)
    }
    const buttons=list.map(({key,info,path,join})=>{
      const who=profile(info.driver)
      const mode=matchRules(info.rules)
      const seats=Number.isInteger(info.size)&&info.size>=1&&info.size<=4?info.size:1
      const arcade=mode.length===-2
      const rolling=openCard(info)
      const format=mode.length===-5?'3D City · '+(rolling?'Open':seats+'/4'):mode.length===-4?passes[mode.pass||0][0]+' · '+(mode.direction===-1?'Uphill':'Downhill')+(mode.challenge?' · Duel':' · Practice'):mode.length===-3?'Tandem · '+(mode.challenge?'Challenge':'Practice'):rolling?(arcade?'Free Roam · Open':'Free Drift · Open'):arcade?'Free Roam '+(info.max===4?seats+'/4':''):mode.length===-1?'Drift':mode.length?mode.length/1000+' km':'Last car'
      const detail=arcade?'\nTraffic '+(mode.traffic?'on':'off')+' · Live contact':''
      const description=(!world()&&path==='bridge'?'Bridge · ':path==='routed'?'Routed · ':'')+format+' · '+(mode.length===-5?'Chertogi Goroda':mountainMode(mode.length)?'Midnight Touge':worldName(mode.abyss))+' · '+driveLabel(mode.physics??driveOptions(mode.length)[0])+detail
      // Each live LAN entry owns a single button until its connection closes.
      // A repeated preview must not detach a focused/pressed touch target.
      const id=key??info
      let row=nearbyCards.get(id)
      if(!row){
        const button=document.createElement('button')
        button.className='nearbyDriver'
        button.innerHTML='<i class="pilot"></i><strong></strong><span></span><b>Join ›</b>'
        nearbyCards.set(id,row={button})
      }
      const {button}=row
      const signature=JSON.stringify([who.hero,who.nick,paintOf(who),description,arcade,rolling])
      if(row.signature!==signature){
        row.signature=signature
        button.classList.toggle('arcade',arcade)
        button.classList.toggle('live',rolling)
        button.querySelector('b').textContent=rolling?'Ride ›':'Join ›'
        showDriver(button,who,description)
      }
      // The display can be identical even when the join ticket changes.
      button.onclick=()=>{
        const owns=()=>discovery===owner&&!peer&&nearbyCards.get(id)===row
        if(!owns())return
        unlock()
        update()
        if(!owns())return
        if(!join(me(),invited&&invited.token===info.invite?invited.ticket:undefined)){
          if(owns())search()
          return
        }
        if(!owns())return
        clearInvite()
        host=false
        if(rolling)open={id:info.rideId,rules:mode,host:false}
        peer=owner
        discovery=null
        stopSearch() // release the retired directory without closing its admitted link
        waitForLan('Joining '+who.nick,rolling?'Matching the road and traffic…':'Waiting for the driver to accept your request.')
      }
      return button
    })
    // Remove stale nodes first, then move only nodes out of order. An
    // unchanged card keeps its DOM identity and the driver's focus/scroll.
    buttons.forEach((button,index)=>{
      if(container.children[index]!==button)container.insertBefore(button,container.children[index]??null)
    })
    if(invited){
      const idx=list.findIndex(({info})=>info.invite===invited.token)
      if(idx>=0){buttons[idx].click();return}
      nearbyStatus('Joining friend…')
    }
    if(wasEmpty&&buttons.length&&get('driverEditor').hidden&&get('ruleBox').hidden&&!room.querySelector('input:focus,.invited')){
      buttons[0].scrollIntoView({block:'nearest'})
    }
  }
  function search(){
    if(!inside||method!=='lan'||peer||roomHidden())return
    stopSearch()
    const scan=makeLink(LanLink,{group:saved[groupKey()],world:world(),
      ready:()=>{if(discovery===scan)nearbyStatus('Looking for rooms…')},
      rooms:list=>{if(discovery===scan)presentRooms(list)}})
    discovery=scan
    nearbyStatus(world()?'Opening global rooms…':'Finding your network…')
    scan.start(false)
  }
  // Probe through the same encrypted channel as the manual directory.
  // Keep the host slot unclaimed until the scan actually found no match.
  let quick=null
  const picker=document.createElement('dialog')
  picker.id='quickPicker'
  picker.innerHTML='<small>GLOBAL ONLINE</small><strong role="status"></strong><button>Cancel</button>'
  document.body.append(picker)
  const prompt=picker.querySelector('strong')
  function finishQuick(){
    const job=quick
    if(!job)return
    quick=null
    clearTimeout(job.deadline)
    retireQuickScan(job)
    if(!quick)picker.close()
  }
  function retireQuickScan(job){
    const scan=job.scan
    job.scan=job.joining=null
    clearTimeout(job.timeout)
    clearTimeout(job.knockRetry)
    job.knockRetry=job.timeout=null
    if(scan!==peer)scan?.close()
  }
  picker.querySelector('button').onclick=()=>close()
  picker.oncancel=e=>{e.preventDefault();close()}
  function driveOffline(length){
    const local={id:random(),rules:matchRules(quickRules(saved,length)),host:true,instant:true}
    live(local,null)
    rideOffline()
  }
  function scanQuick(job){
    if(job!==quick||peer)return
    retireQuickScan(job)
    if(job!==quick||job.scan||peer)return
    prompt.textContent='Finding a driver…'
    const ownsScan=()=>job===quick&&job.scan===scan&&!peer
    let rechecked=false
    const claim=()=>{
      if(!ownsScan()||job.joining===scan)return
      job.seen=new Set(scan.peer?.bridge?.rooms)
      retireQuickScan(job)
      if(job!==quick||job.scan||peer)return
      prompt.textContent='Opening your ride…'
      advertise(job.length,true,job)
    }
    const scan=job.scan=makeLink(LanLink,{
      world:world(),group:saved[groupKey()],
      ready(){
        if(!ownsScan()||job.timeout!==null)return
        const delay=world()?9000:3400
        job.timeout=setTimeout(()=>{
          if(!ownsScan())return
          // City is already playable locally during this search. Don't
          // abandon a real but slow host and permanently fork the two rides.
          // Bound the grace to the preview channel's own timeout; no new
          // polling, and an empty Global directory can still claim at once.
          if(job.length===-5&&(scan.awaitingPreview||job.knockRetry!=null)){
            job.timeout=setTimeout(claim,13000-delay)
          }else claim()
        },delay)
      },
      rooms(list){
        if(!ownsScan()||job.joining===scan)return
        const ids=scan.peer?.bridge?.rooms
        const best=list.find(({info})=>sameRide(info,job.rules)&&
          (!info.compat||info.compat===job.compat))
        if(!best){
          // City geometry can keep a newly elected host busy for several
          // seconds. An unanswered room is not evidence of an empty map.
          if(world()&&ids&&list.length>=ids.size)claim()
          else prompt.textContent='Checking open rides…'
          return
        }
        // A native close may call onClose inside join(), before peer can
        // adopt this scan. This exact join still owns the usual retry.
        job.joining=scan
        let joined
        try{joined=best.join(me())}
        finally{if(job.joining===scan)job.joining=null}
        if(!ownsScan())return
        if(!joined){
          // A full outgoing queue can refuse the knock *before* it is sent.
          // Re-read the current cards once, never replay a sent request or
          // retain a stale host/card after the driver leaves or cancels.
          if(job.length===-5&&!rechecked){
            rechecked=true
            job.knockRetry=setTimeout(()=>{
              job.knockRetry=null
              if(ownsScan())scan.list()
            },300)
          }
          return
        }
        clearTimeout(job.knockRetry)
        clearTimeout(job.timeout)
        job.timeout=null
        host=false
        peer=scan
        rules=matchRules(best.info.rules)
        open={id:best.info.rideId,rules,host:false,instant:true}
        prompt.textContent='Joining '+profile(best.info.driver).nick+'…'
      }
    })
    scan.start(false)
  }
  function findRide(length){
    unlock()
    update()
    const job=quick={length,rules:matchRules(quickRules(saved,length)),retries:0,
      compat:rideCompatibility(length)}
    if(length===-5){
      if(!activeRace().city||!activeRace().openLAN){
        open={id:random(),rules:job.rules,host:true,instant:true}
        live(open,null)
      }
    }else picker.showModal()
    if(job!==quick)return
    job.deadline=setTimeout(()=>{if(job===quick)close('Connection timed out')},20000)
    scanQuick(job)
  }
  function rideCompatibility(length){
    return [pauseVersion,handlingProtocol,weatherVersion,length===-5?cityProtocol:length===-4?descentVersion:''].join('/')
  }
  function advertise(free=false,instant=false,job=null){
    if(peer||method!=='lan'||job&&job!==quick)return
    const rolling=[-1,-2,-4,-5].includes(free)
    clearInvite()
    stopSearch()
    unlock()
    update()
    if(peer||method!=='lan'||job&&job!==quick)return
    host=true
    if(rolling){
      const keeping=rules.length===free
      const choice=handlingFor(saved,free)
      const physics=keeping?rules.physics??choice:choice
      rules=matchRules(instant?quickRules(saved,free):{...(keeping?rules:{abyss:saved.abyss}),length:free,challenge:false,direction:1,physics,weather:keeping&&freeHandling(free)?rules.weather:saved.weather})
      open={id:random(),rules,host:true,instant}
    }else waitForLan('Creating room…',world()?'Opening your Global room…':'Looking for both Wi-Fi routers.')
    const ready=()=>{
      if(peer!==link)return
      if(job&&quick===job){
        finishQuick()
        if(peer!==link)return
        if(job.length===-5)activeRace().retryCount=0
        live(open,null)
      }
      if(peer!==link)return
      if(open)drawPing(true)
      else waitForLan('Room open','Choose '+network()+', open Online and tap '+me().nick+'.')
    }
    const link=peer=makeLink(LanLink,{
      group:saved[groupKey()],world:world(),
      occupied(slot){
        if(peer!==link||!job||quick!==job||job.seen.has('r'+slot)||job.retries>=2)return false
        job.retries++
        peer=null
        open=null
        link.close()
        scanQuick(job)
        return true
      },
      acceptInvite:ticket=>!open&&friends.consumeInvitation(ticket),
      preview:()=>open?{driver:me(),rules,openRide:openVersion,rideId:open.id,compat:rideCompatibility(rules.length)}:{driver:me(),rules,invite:friends.token},
      vacant,
      extraRequest,joined,left,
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
    if(rolling&&!job)live(open,null)
    if(peer===link)link.start(true)
  }
  function setMethod(next){
    if(peer)return
    if(next!==method)clearInvite()
    stopSearch()
    method=next
    draw()
    if(next==='lan')search()
  }
  for(const button of get('methods').children)button.onclick=()=>setMethod(button.dataset.method)
  get('startOpen').onclick=()=>advertise(rules.length)
  get('lanHost').onclick=()=>advertise()
  const groupName=get('homeWord')
  const shareGroup=document.createElement('button')
  shareGroup.id='shareGroup'
  shareGroup.textContent='Copy party link'
  get('homeGroup').before(shareGroup)
  shareGroup.onclick=async()=>{
    if(peer||!inside)return
    if(!saved[groupKey()]){
      groupName.value=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>x.toString(16).padStart(2,'0')).join('')
      applyScope(false)
    }
    const group=saved[groupKey()]
    const url=shareGameRoot(location,globalThis.Capacitor)+'#party/'+(world()?'global':'lan')+'/'+group
    try{
      await navigator.clipboard.writeText(url)
      notify('Link copied · Select the same city or create a room')
    }catch{
      groupName.value=group
      get('homeGroup').open=true
      groupName.select()
      notify('Share this group name on both devices')
    }
  }
  function showScope(){
    const word=homeWord(saved[groupKey()])
    groupName.setAttribute('aria-label',network()+' group')
    groupName.value=word
    get('lanScope').textContent=word?'Group · '+word:world()?'Worldwide · Public':'Auto · Wi-Fi and extenders'
    get('homeAuto').textContent=world()?'Public':'Auto'
    get('homeGroup').querySelector('p').textContent=world()?'Group names only filter rooms. Anyone with the name can see open rides.':'Auto tries both routers first. Still missing a friend? Set the same group on both devices once. Use a unique name, never a Wi-Fi password.'
    get('homeGroup').querySelector('summary').innerHTML=word?'Shared group <b>Change or reset</b>':world()?'Meet friends <b>Use a shared group</b>':'Two routers? <b>Use a shared group</b>'
    get('homeNote').textContent='3–16 letters or digits · Internet for discovery'
    get('homeAuto').disabled=!word
    shareGroup.textContent=world()?'Copy party link':'Link home devices · Copy link'
  }
  function applyScope(auto){
    if(peer||!inside||method!=='lan')return
    const word=auto?'':homeWord(groupName.value)
    if(!auto&&!word){
      get('homeNote').textContent='Enter 3–16 letters A–Z or digits 0–9.'
      groupName.focus()
      return
    }
    saved[groupKey()]=word
    save()
    groupName.blur()
    get('homeGroup').open=false
    showScope()
    clearInvite()
    networkChanged()
    search()
  }
  saved.lanGroup=homeWord(saved.lanGroup)
  saved.globalGroup=homeWord(saved.globalGroup)
  showScope()
  get('homeSave').onclick=()=>applyScope(false)
  get('homeAuto').onclick=()=>applyScope(true)
  groupName.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyScope(false)}}
  const refresh=get('lanRefresh')
  let flashTimer
  refresh.onclick=()=>{
    if(peer||!inside||method!=='lan')return
    clearTimeout(flashTimer)
    refresh.classList.remove('refreshing')
    void refresh.offsetWidth
    refresh.classList.add('refreshing')
    flashTimer=setTimeout(()=>refresh.classList.remove('refreshing'),740)
    // A second tap while scope/directory startup is pending belongs to the
    // same search. Its own deadline already clears an unreachable directory.
    if(!discovery)search()
    if(discovery){
      nearbyStatus('Refreshing rooms…')
      discovery.rescan?.()
    }
  }
  get('lanCancel').onclick=()=>close()
  get('lanAccept').onclick=get('acceptGuest').onclick=()=>peer?.accept()
  get('declineGuest').onclick=()=>peer?.decline()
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
  for(const [id,delta] of [['carBack',-1],['carForward',1]]){
    get(id).onclick=()=>{
      if(preparation.id!==null||ready&&!host)return
      changeCar(delta)
      update()
      if(!friend)peer?.refreshPreview?.()
    }
  }
  for(const b of get('heroes').children)b.onclick=()=>{saved.hero=+b.dataset.hero;update()}
  for(const b of get('format').children)b.onclick=()=>edit({length:+b.dataset.len})
  get('roomPhysics').onclick=()=>{
    const options=driveOptions(rules.length)
    edit({physics:options[(options.indexOf(rules.physics??options[0])+1)%options.length]})
  }
  get('roomWeather').onclick=()=>edit({weather:nextWeather(rules.weather??'clear')})
  get('stage').onclick=()=>edit(mountainMode(rules.length)?{direction:-rules.direction}:{abyss:nextWorld(rules.abyss)})
  get('pairRoles').onclick=()=>edit({hostLead:!rules.hostLead})
  get('pairChallenge').onclick=()=>edit({challenge:!rules.challenge})
  get('lives').onclick=()=>edit({lives:rules.lives===1?3:1})
  get('traffic').onclick=()=>edit({traffic:!rules.traffic})
  const partyModes=new Set([1000,3000,0,-1,-2,-3,-4,-5])
  function startParty(length){
    if(!partyModes.has(length)||!inside||!friend||open||match||preparation.id!==null||!available())return
    if(!host){send({type:'partyLaunch',length,revision});return}
    if(crew.members.size>1&&!freeHandling(length))return
    if(ruleDelivery.waiting()){notify('Room rules are still syncing. Try again shortly.');return}
    edit({length})
    if(rules.length!==length||incompatible()){notify(versionHint());return}
    if(ruleDelivery.waiting()){notify('Room rules are still syncing. Try again shortly.');return}
    ready=true
    prepareHostedRound(true)
  }
  for(const entry of get('format').children){
    const button=entry.cloneNode(true)
    button.onclick=()=>startParty(+button.dataset.len)
    get('partyLaunch').querySelector('div').append(button)
  }
  get('readyRace').onclick=()=>{
    if(!friend||match||!available()||preparation.id!==null||!host&&!rulesReceived)return
    if(incompatible()){notify(versionHint());return}
    unlock()
    if(host&&ready){
      prepareHostedRound(false)
    }else if(!host){
      const link=peer,yes=!ready,at=revision
      if(send({type:'ready',yes,revision:at})&&peer===link&&revision===at&&!match)ready=yes
      draw()
    }
  }
  document.addEventListener('visibilitychange',roomVisibility)
  window.addEventListener('pagehide',event=>{
    pageHidden=true
    // main saves the active ride before disposing a permanent departure.
    // Avoid starting an offline fallback as the document is being destroyed.
    if(event.persisted)roomVisibility()
  })
  window.addEventListener('pageshow',()=>{
    pageHidden=false
    roomVisibility()
  })
  function dispose(){
    if(disposed)return
    disposed=true
    inside=false
    try{records.flush()}finally{
      if(peer||discovery||quick||retryCity||match||open||clean||invited)close(null,false,true)
    }
  }
  function roomVisibility(){
    if(disposed)return
    const hidden=roomHidden()
    // A cached page gets two independent signals. Retire a pending search
    // on either suspend edge, and wake once both have returned to foreground.
    if(suspended===hidden)return
    suspended=hidden
    vinyl.park(hidden)
    if(hidden){
      if(quick)close(quick.length===-5?'Backgrounded':undefined)
      records.flush()
      stopSearch()
      if(!host||preparation.id!==null)standDown()
    }else{
      lastRx=performance.now()
      probes.foreground(lastRx)
      rejoinCity()
      search()
    }
  }
  return {
    dispose,standDown,switchHandling,
    recordChange(driver,index,direction){
      if(driver&&driver===match&&!match.finished&&world())spread({type:'passBoard',id:match.id,index,direction})
    },
    quickDrive(length){
      if(quick)return true
      if(roomHidden()||peer||!navigator.onLine||!available())return false
      method='lan'
      rules=preferences()
      if(world()||length===-5||length===-4)findRide(length)
      else advertise(length,true)
      return true
    },
    choose:edit,
    exitCity(){
      if(!activeRace().city)return
      close(null,false,true)
      exit()
    },
    inviteParty(){
      if(!inside||peer)return
      if(method!=='lan')setMethod('lan')
      shareGroup.click()
      edit({length:-5})
      advertise()
    },
    get profile(){
      const seat=host?0:peer?.seat||1
      const members=[]
      if(friend){
        members.push({seat:host?peer.primary||1:0,who:friend})
        for(const entry of crew.members.values()){
          if(entry.seat!==seat&&entry.seat!==members[0].seat)members.push({seat:entry.seat,who:entry.who})
        }
      }
      const capacity=freeHandling(rules.length)?4:2
      return {self:me(),totals:records.totals(),host,seat,capacity,members,online:!!peer,network:network(),
        canInvite:!peer||host&&method==='lan'&&members.length+1<capacity&&!open&&preparation.id===null,
        preparing:preparation.id!==null&&rules.length===-5&&!preparation.ready,busy:preparation.id!==null||!!peer&&!friend&&!host}
    },
    rename(value){
      nick.value=profile({nick:value}).nick
      update()
      if(!friend)peer?.refreshPreview?.()
    },
    startParty,
    hostInvite(){
      if(!inside)return
      if(!peer){
        if(method!=='lan')setMethod('lan')
        edit({length:-5})
        advertise()
      }else if(host)peer.refreshPreview?.()
    },
    joinInvite(token,ticket){
      if(peer||!inside||method!=='lan')return
      get('notice').hidden=true
      clearInvite()
      const request=invited={token,ticket}
      inviteTimer=setTimeout(()=>{
        // Only the current discovery intent can expire. Repaint the
        // ordinary directory without reconnecting or retrying a guest.
        if(!clearInvite(request))return
        discovery?.list()
        notify('Room unavailable. Try another invitation.')
      },24000)
      search()
      nearbyStatus('Joining friend…')
    },
    endSoloRide(){
      if(quick?.length===-5||open?.host&&!match){close(null,false,true);exit()}
    },
    drawPing,
    get ping(){return lag().ms},
    get pingTarget(){return lag().target},
    get playerPing(){const {ms,target}=lag();return target==='hub'?null:ms},
    get paired(){return !!friend},
    get path(){return peer?.path||''},
    get match(){return match},
    enter(){
      showScope()
      if(!peer&&!friend)rules=preferences()
      if(quick)close(null,false,true)
      if(open&&!match){
        endOpen()
        close(null,false)
      }else endOpen()
      friends.refresh()
      inside=true
      if(match){
        records.leaveRide()
        crew.reset()
        spread({type:'lobby',id:match.id})
        peer?.setLobby?.(true)
        crew.write(peer)
        match=null
        away.cancel()
        ready=false
      }
      room.scrollTop=0
      update()
      if(!discovery)search()
    },
    show(visible){
      room.hidden=!visible
      inside=visible
      if(!visible){
        clearInvite()
        stopSearch()
      }
    },
    leave,
    driveVisible(visible){
      chat.hidden=!visible||!match?.city
      closeChat()
      nextLag=0
      if(!visible)badge.hidden=true
      if(!open)return
      if(visible)social.show(friend?.nick,host,world(),peer?.hasHub,!!saved.globalGroup)
      else social.hide()
      if(host&&!match)peer?.setLobby?.(visible)
    },
    setPaused(paused){
      if(!match||match.finished)return
      if(paused)records.flush()
      setAway(match,activeRace(),paused,away.send,performance.now())
    }
  }
}
