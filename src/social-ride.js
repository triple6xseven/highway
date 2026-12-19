const formats = new Map([[1000,'1 km'], [3000,'3 km'], [-1,'Drift'],[-4,'Downhill']])
const validId = id => Number.isInteger(id) && id >= 0 && id <= 0xffffffff
const clean = value => typeof value === 'string' && value.length <= 120
  ? value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() : ''

// The existing LAN link supplies identity and ordering. Never start a race
// from a packet. A matching acceptance lets the host prepare a Ready lobby.
export function rideSession({send, friends, notify, challenge, changed, message, now = () => performance.now()}) {
  let active=false, host=false, pending=null, timer
  let nextSend=0, nextReceive=0, nextOffer=0, nextInvite=0
  function transmit(payload) {
    if (send(payload)) return true
    notify('Could not send. Check the connection.')
    return false
  }
  function setPending(value) {
    clearTimeout(timer)
    pending=value
    if (value) timer=setTimeout(() => {
      setPending(null)
      notify('Duel invitation expired')
    },30000)
    changed()
  }
  function post(value) {
    const text=clean(value)
    if (!active || !friends.mutual || !text) return false
    if (now()<nextSend) { notify('Wait a moment before sending again.'); return false }
    if (!transmit({action:'message',text})) return false
    nextSend=now()+800
    message(text,true)
    return true
  }
  function offer(length) {
    if (!active || pending || !formats.has(length)) return
    if (now()<nextOffer) { notify('Wait a moment before inviting again.'); return }
    const id=crypto.getRandomValues(new Uint32Array(1))[0]
    if (!transmit({action:'offer',id,length})) return
    nextOffer=now()+2000
    setPending({id,length,incoming:false})
  }
  function reply(yes) {
    if (!active || !pending || (yes && !pending.incoming)) return
    const {id,length}=pending
    const sent=transmit({action:yes?'accept':'decline',id})
    setPending(null)
    if (yes && sent && host) challenge(length)
  }
  function receive(m) {
    if (!active || !m) return
    if (m.action==='message') {
      if (!friends.mutual || now()<nextReceive) return
      const text=clean(m.text)
      if (!text) return
      nextReceive=now()+500
      message(text,false)
      return
    }
    if (!validId(m.id)) return
    if (m.action==='offer') {
      if (!formats.has(m.length) || now()<nextInvite) return
      nextInvite=now()+1500
      if (pending) {
        if (pending.id!==m.id) transmit({action:'decline',id:m.id})
        return
      }
      setPending({id:m.id,length:m.length,incoming:true})
      notify(formats.get(m.length)+' duel offered · Open ride panel')
    } else if (pending?.id===m.id) {
      if (m.action==='decline') {
        setPending(null)
        notify('Duel invitation closed')
      } else if (m.action==='accept' && !pending.incoming) {
        const {length}=pending
        setPending(null)
        if (host) challenge(length)
      }
    }
  }
  return {
    get pending(){return pending},
    show(isHost){active=true;host=!!isHost},
    hide(){active=false;setPending(null)},
    reset(){this.hide();nextSend=nextReceive=nextOffer=nextInvite=0},
    receive, post, offer, reply
  }
}

export function installSocialRide({send, friends, notify, challenge, lobby, leave}) {
  const button=document.createElement('button')
  button.id='rideSocial'
  const label=document.createElement('span')
  button.append(label)
  button.hidden=true
  button.setAttribute('aria-controls','ridePanel')
  document.getElementById('hud').append(button)
  const panel=document.createElement('section')
  panel.id='ridePanel'
  panel.hidden=true
  panel.setAttribute('aria-label','LAN ride')
  panel.innerHTML=`
    <div class="rideHead"><small>LAN</small><strong></strong>
      <button id="rideLobby">Lobby</button>
      <button id="rideClose" aria-label="Close LAN panel"><svg><use href="#i-close"/></svg></button>
    </div>
    <p id="rideSolo" hidden>One player can join you on this road. Open the lobby to end this ride and change the rules.</p>
    <div id="rideFriends"></div>
    <div id="rideChat" hidden>
      <ol id="rideLog" role="log" aria-label="Ride messages"></ol>
      <form><input id="rideMessage" type="text" maxlength="120" placeholder="Message friend" aria-label="Message friend" enterkeyhint="send" autocomplete="off">
      <button id="rideSend">Send</button></form>
    </div>
    <small id="rideStatus" role="status">Invite to a duel</small>
    <div id="rideDuels"><button data-length="1000">1 km</button><button data-length="3000">3 km</button><button data-length="-1">Drift</button><button data-length="-4">Downhill</button></div>
    <div id="rideReply" hidden><button id="rideAccept">Accept</button><button id="rideDecline">Decline</button></div>
    <button id="rideLeave" hidden>Leave ride</button>`
  document.body.append(panel)
  const get=id=>document.getElementById(id)
  const bar=get('friendBar'), home=document.createComment('Friend controls')
  const log=get('rideLog'), field=get('rideMessage')
  let count=2,nick='', unread=0, network='LAN', connected=false
  const session=rideSession({send,friends,notify,challenge,changed:render,message})
  function render() {
    const {pending}=session
    const attention=pending?.incoming || unread>0
    label.textContent=network+' · '+(!nick?(network==='Global'?(connected?'Host':'Linking'):'Open'):pending?.incoming?'Duel':unread||count)
    button.classList.toggle('live',attention)
    button.setAttribute('aria-expanded',String(!panel.hidden))
    get('rideChat').hidden=!friends.mutual
    get('rideStatus').textContent=!pending?'Invite to a duel':
      formats.get(pending.length)+(pending.incoming?' · Duel invitation':' · Waiting for reply')
    get('rideSolo').hidden=!!nick
    get('rideStatus').hidden=!nick
    get('rideDuels').hidden=!nick||!!pending
    get('rideReply').hidden=!pending
    get('rideAccept').hidden=!pending?.incoming
    get('rideDecline').textContent=pending?.incoming?'Decline':'Cancel'
  }
  function message(text,mine) {
    const row=document.createElement('li')
    row.textContent=text
    row.className=mine?'mine':'theirs'
    row.setAttribute('dir','auto')
    log.append(row)
    if (log.childElementCount>24) log.firstElementChild.remove()
    if (!mine && panel.hidden) unread=Math.min(24,unread+1)
    log.scrollTop=log.scrollHeight
    render()
  }
  function close() {
    if (panel.contains(document.activeElement)) document.activeElement.blur()
    if (home.parentNode) home.replaceWith(bar)
    panel.hidden=true
    render()
  }
  button.onclick=()=>{
    if (!panel.hidden) return close()
    bar.replaceWith(home)
    get('rideFriends').append(bar)
    panel.hidden=false
    unread=0
    render()
    log.scrollTop=log.scrollHeight
  }
  panel.onkeydown=e=>{
    e.stopPropagation()
    if (e.key==='Escape') close()
  }
  get('rideClose').onclick=close
  get('rideLobby').onclick=()=>{close();lobby()}
  get('rideLeave').onclick=()=>{close();leave()}
  panel.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    if (session.post(field.value)) field.value=''
  }
  for (const choice of get('rideDuels').children) choice.onclick=()=>session.offer(+choice.dataset.length)
  get('rideAccept').onclick=()=>session.reply(true)
  get('rideDecline').onclick=()=>session.reply(false)
  friends.observePair(render)
  function hide() {
    button.hidden=true
    session.hide()
    close()
  }
  function reset() {
    hide()
    session.reset()
    unread=0
    nick=field.value=''
    log.replaceChildren()
  }
  return {
    drivers(n){if(count!==n){count=n;render()}},
    connected(value){
      if(value===connected)return
      connected=value
      render()
    },
    show(name,host,world=false,ready=false,group=false) {
      connected=ready
      network=world?'Global':'LAN'
      panel.querySelector('small').textContent=network
      nick=clean(name)
      if (nick) session.show(host)
      else reset()
      get('rideLeave').hidden=!nick||host||!leave
      get('rideLobby').textContent=world&&!nick?'Find rooms':'Lobby'
      panel.setAttribute('aria-label',network+' ride')
      get('rideClose').setAttribute('aria-label','Close ride panel')
      get('rideSolo').textContent=world?
        'You are hosting. Select the same map to join automatically, or use Join room to pick a driver. '+(group?'Use the same group name. ':'Both players must use Public. ')+
        'Find rooms ends this ride and opens the list.':
        'One player can join you on this road. Open the lobby to end this ride and change the rules.'
      panel.querySelector('strong').textContent=nick||(world?(group?'Group':'Public'):'Open ride')
      button.hidden=false
      render()
    },
    hide,reset,post:session.post,receive:session.receive
  }
}
