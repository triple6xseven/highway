import {driverLocation,driverReady,regroup} from './city/crew.js'
import {cityCareer} from './city/career.js'
import {exploration} from './city/exploration.js'
import {RelicHunt,relics} from './city/relics.js'
import {models} from './garage.js'
import {paintOf,swatch} from './paint.js'
import {heroes} from './duel.js'
import './lobby-profile.css'

const get=id=>document.getElementById(id)
const markup=`
  <div class="driverTop">
    <h2>Lobby <span id="partyScope"></span></h2>
    <button id="driverClose" aria-label="Close profile" autofocus><svg><use href="#i-close"/></svg></button>
  </div>
  <div class="driverBody">
    <div>
      <section class="driverPass">
        <svg class="passArt" viewBox="0 0 310 134" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="passSun" x2="0" y2="1"><stop stop-color="#ffedac"/><stop offset="1" stop-color="#ff4196"/></linearGradient>
            <clipPath id="passCut"><path d="M170 0H310V36H170zM170 38H310V46H170zM170 49H310V56H170zM170 60H310V66H170zM170 71H310V75H170z"/></clipPath>
          </defs>
          <circle cx="260" cy="47" r="44" clip-path="url(#passCut)" fill="url(#passSun)"/>
          <path fill="#14102a" d="M175 66L200 35 218 63 233 48 247 65 280 42 310 59V134H175z"/>
          <path stroke="#b65fc9" opacity=".8" d="M175 78H310M170 83H310M160 91H310M155 103H310M145 122H310M255 75L180 134M261 75L242 134M267 75L302 134M273 75L356 134M248 75L114 134"/>
        </svg>
        <small>Driver profile</small>
        <div class="passRow"><i id="driverPortrait" class="pilot"></i>
          <div><input id="profileNick" aria-label="Nickname" autocomplete="off" spellcheck="false" maxlength="14"><b id="profileCar"></b></div>
        </div>
        <div id="driverRating"></div>
      </section>
      <section id="cityWins" aria-label="City wins on this device">
        <div><b>Last Light</b><strong></strong><small></small></div>
        <div><b>Duels</b><strong></strong><small></small></div>
      </section>
      <section id="explorer" aria-label="City discoveries">
        <span>Reflex R<b></b></span><span>Places<b></b></span><span>Passes<b></b></span>
      </section>
      <div id="seatLine" class="crewLine"><b>Drivers</b><span id="profileSeats"></span></div>
      <div id="profileParty"></div>
      <div id="profileSocial"></div>
      <section id="recentDrivers" hidden>
        <button id="recentHead" aria-expanded="false" aria-controls="recentDetails">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5m-5 0a8.6 8.6 0 1 1 1.7 7M12 7v5l3 2"/></svg>
          <span>Last visits <b id="visitCount"></b></span><i></i>
        </button>
        <div id="recentDetails" hidden>
          <ol id="recentNames" aria-label="Recent Global drivers"></ol>
          <button id="shareVisit" aria-pressed="true">Show my visits <b></b></button>
          <small id="visitHint"></small>
        </div>
      </section>
    </div>
    <section id="rideDeck" hidden>
      <div class="crewLine"><b>Riding together</b><button id="callRide">Bring all</button></div>
      <div id="rideCards"></div>
      <p role="status" id="rideNotice"></p>
      <button id="rideMap">Show on map ›</button>
    </section>
    <section class="friendDeck">
      <div class="crewLine"><b>Friends</b><span id="friendCount"></span></div>
      <div id="profileFriends"></div>
      <p role="status" id="lobbyStatus"></p>
      <div id="partyActions">
        <button id="createLobby" class="primary">Create lobby</button>
        <button id="profileLink">Copy invite link</button>
        <button id="launchCity" class="primary">Drive together · City</button>
        <button id="launchHighway">Highway</button>
      </div>
      <button id="advancedLobby">Find rooms &amp; rules ›</button>
    </section>
  </div>`

export function installLobby({room,friends,enter,phase,saved,game,park,openMap,onEdit}){
  const dialog=document.createElement('dialog')
  dialog.className='panel'
  dialog.id='driverProfile'
  dialog.setAttribute('aria-label','Driver profile and lobby')
  dialog.innerHTML=markup
  document.body.append(dialog)
  const nick=get('profileNick'),bar=get('friendBar'),origin=bar.parentElement,anchor=bar.nextSibling
  let timer,signature,ride,pageAway=false
  const body=dialog.querySelector('.driverBody')
  function stopRefresh(){
    clearInterval(timer)
    timer=undefined
  }
  const canRefresh=()=>dialog.open&&!document.hidden&&!pageAway
  function syncRefresh(redraw=false){
    if(!canRefresh()){stopRefresh();return}
    if(timer!==undefined)return
    timer=setInterval(draw,600)
    if(redraw)draw()
  }
  // An installed phone app can deliver visibility and BFCache events in
  // either order. Keep the dialog, but only poll while both say foreground.
  document.addEventListener('visibilitychange',()=>syncRefresh(true))
  window.addEventListener('pagehide',()=>{pageAway=true;stopRefresh()})
  window.addEventListener('pageshow',()=>{pageAway=false;syncRefresh(true)})
  const move=(seat,bring)=>{
    if(!ride||ride!==game().match)return close()
    get('rideNotice').textContent=regroup(game(),seat,bring)
  }
  get('callRide').onclick=()=>move(-1,true)
  const cards=[0,1,2].map(()=>{
    const card=document.createElement('div')
    card.className='rideCard'
    card.innerHTML='<i class="pilot"></i><div><b></b><small></small></div><button>Join</button><button>Bring</button>'
    const [image,info,join,call]=card.children
    join.onclick=()=>move(+card.dataset.seat,false)
    call.onclick=()=>move(+card.dataset.seat,true)
    get('rideCards').append(card)
    return {card,image,info,join,call}
  })
  function renderRide(){
    const now=performance.now(),allowed=ride.mayGather
    const group=ride.drivers
    let any=false
    for(let i=0;i<cards.length;i++){
      const {card,image,info,join,call}=cards[i],d=group[i]
      card.hidden=!d
      if(!d)continue
      const {hero,variant,nick}=d.friend
      const ready=driverReady(d,now)
      card.dataset.seat=d.remoteSeat
      image.className='pilot p'+hero
      info.firstChild.textContent=nick+' · '+models[variant][0]+(d.friend.plate?' · '+d.friend.plate:'')
      info.lastChild.textContent=ready?driverLocation(d):'Connecting…'
      join.setAttribute('aria-label','Join '+nick)
      call.setAttribute('aria-label','Bring '+nick+' here')
      join.disabled=!ready
      call.hidden=!allowed
      call.disabled=!ready||!!d.away
      any||=!call.disabled
    }
    get('callRide').hidden=!allowed||group.length<2
    get('callRide').disabled=!any
  }
  const head=get('recentHead'),details=get('recentDetails'),share=get('shareVisit')
  const clock=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
  let recent=null
  function visits(rows){
    recent=rows
    if(!dialog.open)return
    share.setAttribute('aria-pressed',String(saved.shareVisits!==false))
    share.querySelector('b').textContent=saved.shareVisits===false?'Off':'On'
    get('visitCount').textContent=rows?.length||''
    get('visitHint').textContent=(saved.globalGroup?'This group':'Public Global')+' · Last 7 days · Local time'
    const list=get('recentNames')
    if(!rows?.length){
      list.textContent=rows?'No recent visits':'No recent data yet'
      return
    }
    const items=rows.map(({name,when,self})=>{
      const li=document.createElement('li'),time=document.createElement('time'),who=document.createElement('bdi')
      const date=new Date(when)
      time.dateTime=date.toISOString()
      time.textContent=clock.format(date)
      who.textContent=name+(self?' · You':'')
      if(self)li.className='myVisit'
      li.append(who,time)
      return li
    })
    list.replaceChildren(...items)
  }
  head.onclick=()=>{
    details.hidden=!details.hidden
    head.setAttribute('aria-expanded',String(!details.hidden))
    if(!details.hidden){
      const offset=details.getBoundingClientRect().bottom-body.getBoundingClientRect().bottom
      if(offset>0)body.scrollTop+=offset+4
    }
  }
  share.onclick=()=>{
    saved.shareVisits=saved.shareVisits===false
    visits(null)
    onEdit()
  }
  function badge(){
    const me=room.profile.self
    get('partyInvite').querySelector('i').className='pilot p'+me.hero
    get('partyInvite').querySelector('b').textContent=me.nick
  }
  function applyName(){
    if(nick.value!==room.profile.self.nick){
      room.rename(nick.value)
      onEdit()
      nick.value=room.profile.self.nick
      badge()
    }
  }
  nick.onchange=applyName
  nick.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();nick.blur()}
    e.stopPropagation()
  }
  function draw(){
    if(!canRefresh())return
    if(ride&&(ride!==game().match||ride.finished||phase()!=='drive'))return close()
    if(!get('lanRequest').hidden||!get('extraJoin').hidden)return close()
    const {self,totals,host,seat,capacity,members,online,network,canInvite,busy,preparing}=room.profile
    const paired=members.length>0,home=phase()==='menu'
    const scope=home&&saved.quickMode==='solo'?'Solo':network
    get('recentDrivers').hidden=!!ride||scope!=='Global'
    get('partyScope').textContent=scope+' · '+(paired?(host?'Host':'Guest'):online?host?'Room open':'Joining':'Ready')
    get('driverPortrait').className='pilot p'+self.hero
    get('profileCar').textContent=heroes[self.hero]+'  /  '+models[self.variant][0]
    get('driverRating').textContent=totals.rating+' local MMR   ·   '+totals.wins+' W  '+totals.losses+' L  '+totals.draws+' D'
    if(ride)return renderRide()
    get('profileSeats').textContent=(members.length+1)+' / '+(online?capacity:4)
    get('friendCount').textContent=friends.size||''
    const rows=[{seat,who:self},...members].sort((a,b)=>a.seat-b.seat)
    const key=JSON.stringify([seat,rows])
    if(signature!==key){
      signature=key
      get('profileParty').replaceChildren(...rows.map(({seat:s,who})=>{
        const el=document.createElement('div')
        el.innerHTML='<i class="pilot"></i><b></b><small></small>'
        el.querySelector('i').classList.add('p'+who.hero)
        el.querySelector('b').textContent=who.nick+(s===seat?' · You':'')
        const caption=el.querySelector('small')
        caption.textContent=(s===0?'Host':models[who.variant][0])+(who.plate?' · '+who.plate:'')
        caption.style.setProperty('--coat',swatch(paintOf(who)))
        return el
      }))
    }
    for(const button of get('profileFriends').querySelectorAll('[data-invite]'))button.hidden=!canInvite
    get('lobbyStatus').textContent=!navigator.onLine?'Offline · Saved friends are available here.':
      preparing?'Preparing streets…':busy?(paired?'Starting the ride…':'Joining your friend…'):
      paired?'Start a ride for everyone in this lobby.':
      online?'Waiting for your crew. Friends can accept from their lobby.':
      scope==='Solo'?'Creating a lobby switches Solo to Global.':'Invite a friend on the same network or in the same group.'
    get('createLobby').hidden=get('profileLink').hidden=online
    get('createLobby').disabled=get('profileLink').disabled=!navigator.onLine
    get('launchCity').hidden=get('launchHighway').hidden=!paired
    get('launchCity').disabled=get('launchHighway').disabled=busy
    get('advancedLobby').textContent=paired?'Room rules & more rides ›':online?'Open waiting room ›':'Find rooms & rules ›'
  }
  function show(){
    if(!dialog.open){
      // A native close event is queued. Reopening must replace the old
      // refresh now; that event must not stop the new dialog's refresh.
      stopRefresh()
      ride=phase()==='drive'&&game().city?game().match:null
      if(ride){
        park()
        get('rideNotice').textContent=''
      }
      get('rideDeck').hidden=!ride
      dialog.querySelector('.friendDeck').hidden=!!ride
      get('profileParty').hidden=get('seatLine').hidden=!!ride
      nick.readOnly=!!ride
      nick.value=room.profile.self.nick
      if(!get('ridePanel').hidden)get('rideClose').click()
      const stats=cityCareer(saved)
      const [rounds,duels]=get('cityWins').children
      const wins=n=>n+(n===1?' win':' wins')
      rounds.querySelector('strong').textContent=wins(stats.won)
      rounds.lastElementChild.textContent=stats.starts+(stats.starts===1?' round':' rounds')+' · '+stats.storms+(stats.storms===1?' storm cleared':' storms cleared')
      duels.querySelector('strong').textContent=wins(stats.knockouts+stats.streetWon)
      duels.lastElementChild.textContent=stats.knockouts+' knockout · '+stats.streetWon+' street'
      const hunt=game()?.hunt??new RelicHunt()
      const counts=[[hunt.found.size,relics.length],[exploration.places.size,exploration.total],[exploration.passes.size,exploration.routes]]
      counts.forEach(([n,max],i)=>{
        const el=get('explorer').children[i]
        el.firstElementChild.textContent=n+' / '+max
        el.style.setProperty('--fill',n*100/max+'%')
      })
      get('profileSocial').append(bar)
      dialog.showModal()
      visits(recent)
      dialog.scrollTop=body.scrollTop=0
      syncRefresh()
    }
    friends.refresh()
    draw()
  }
  function close(){
    if(!dialog.open)return
    stopRefresh()
    dialog.close()
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  dialog.onclose=()=>{
    if(dialog.open)return
    stopRefresh()
    if(ride)park()
    ride=null
    origin.insertBefore(bar,anchor)
    badge()
  }
  get('driverClose').onclick=close
  get('rideMap').onclick=()=>{close();openMap()}
  get('roomProfile').onclick=get('waitingProfile').onclick=show
  get('createLobby').onclick=()=>{enter();room.hostInvite();draw()}
  get('profileLink').onclick=()=>{enter();room.inviteParty();close()}
  get('advancedLobby').onclick=()=>{enter();close()}
  get('launchCity').onclick=()=>{room.startParty(-5);draw()}
  get('launchHighway').onclick=()=>{room.startParty(-2);draw()}
  badge()
  return {show,close,badge,visits,get visible(){return dialog.open}}
}
