import {observeVisits} from './link/visits.js'
import {Bridge,randomWire} from './link/bridge.js'
import {linkTransport} from './link/route-peer.js'
import {directConfig,lanScope,pathType} from './lan-route.js'

const label = 'hw-live-v1'
const maxLinks = 8
const pulse = 6000
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2,'0')).join('')

// Only a scoped rendezvous may count a connection over a second router.
// Never let an unselected candidate, a relay or a claimed count add a dot.
export async function hostPair(pc,routed=false) {
  function direct(local,remote){
    const type=pathType(local,remote)
    return type==='local'||routed&&type==='routed'
  }
  try {
    const pair = pc.sctp?.transport?.iceTransport?.getSelectedCandidatePair?.()
    if (pair) return direct(pair.local?.type,pair.remote?.type)
    const stats = await pc.getStats()
    let selected, nominated
    stats.forEach(report => {
      if (report.type === 'transport' && report.selectedCandidatePairId) selected = report.selectedCandidatePairId
      if (report.type === 'candidate-pair' && report.nominated && report.state === 'succeeded') nominated = report
    })
    const active = selected ? stats.get(selected) : nominated
    return active?.state === 'succeeded' &&
      direct(stats.get(active.localCandidateId)?.candidateType,stats.get(active.remoteCandidateId)?.candidateType)
  } catch { return false }
}

// A single rendezvous ID per gateway, distinct from every game/room ID.
// The first client introduces visitors using transient IDs only. Every client
// counts its own verified links, never a total supplied by somebody else.
export class NearbyPlayers {
  constructor(Peer, key, change, retry, friends, scope=null) {
    this.scope=scope
    this.friends = friends
    this.hub = label + (scope?'-r-':'-') + key.slice(0,32)
    this.Peer=scope?linkTransport(Peer,scope,label,this.hub):Peer
    this.change = change
    this.retry = retry
    this.links = new Map()
    this.timer = setInterval(() => this.tick(),pulse)
    this.register(true)
  }
  register(leader) {
    this.leader = leader
    this.started = performance.now()
    const id = leader ? this.hub : this.hub + '-' + randomId()
    let peer
    try { peer = new this.Peer(id,{secure:true,debug:0,config:this.scope?directConfig():{iceServers:[]}}) }
    catch { this.lost();return }
    this.peer = peer
    peer.on('error', error => {
      if (this.peer !== peer) return
      if (leader && error.type === 'unavailable-id') {
        this.peer = null
        peer.destroy()
        this.register(false)
      } else if (error.type !== 'peer-unavailable' && error.type !== 'webrtc') this.lost()
    })
    peer.on('disconnected', () => { if (this.peer === peer) this.lost() })
    peer.on('open', () => { if (this.peer === peer && !leader) this.dial(this.hub) })
    peer.on('connection', c => {
      if (this.peer !== peer || (this.scope && c.metadata?.group!==this.scope.tag) || !this.visitor(c.peer) || c.label !== label || c.serialization !== 'json') return c.close()
      // PeerJS announces a candidate before ICE finishes. When the router
      // isolates peers that half-open offer must not block their fallback.
      const pending=this.links.get(c.peer)
      if (pending && c.relay && !pending.c.open && !pending.active) this.drop(pending)
      if (this.links.has(c.peer) || this.links.size >= maxLinks) return c.close()
      this.watch(c)
    })
  }
  visitor(id) {
    return typeof id === 'string' && id !== this.peer.id && id.startsWith(this.hub + '-') &&
      /^[a-f0-9]{16}$/.test(id.slice(this.hub.length+1))
  }
  dial(id) {
    if (this.links.has(id) || this.links.size >= maxLinks) return
    try {
      const c = this.peer.connect(id,{label,metadata:{group:this.scope?.tag},serialization:'json',reliable:true})
      if (c) this.watch(c)
    } catch { if (id === this.hub) this.lost() }
  }
  watch(c) {
    const link = {c, verified:false, active:false, seen:performance.now()}
    const current = () => this.links.get(c.peer) === link
    this.links.set(c.peer,link)
    c.on('open', async () => {
      const direct = (this.scope&&c.relay)||await hostPair(c.peerConnection,!!this.scope)
      if (!current()) return
      if (!direct) return this.drop(link)
      link.verified = true
      this.send(link,'+')
      if (link.received) this.activate(link)
    })
    c.on('data', data => {
      if (!current() || !c.open || typeof data !== 'string' || data.length > 2500) return
      if (data === '+') {
        link.received = true
        link.seen = performance.now()
        if (link.verified && !link.active) this.activate(link)
      } else if (link.active && c.peer === this.hub && this.visitor(data)) this.dial(data)
      else if (link.active && data.startsWith('{')) {
        try { this.friends?.message(link,JSON.parse(data)) } catch {}
      }
    })
    c.on('close', () => this.drop(link))
    c.on('error', () => this.drop(link))
  }
  activate(link) {
    const current=()=>this.links.get(link.c.peer)===link && link.c.open
    // A native heartbeat/intro can synchronously close the channel. The
    // count callback can also leave the lobby. Never publish an old link
    // into the friends roster (or resume its sender after a fresh visit).
    if (!current() || link.active) return
    if (this.leader) {
      for (const other of this.links.values()) if (other.active) {
        this.send(link,other.c.peer)
        if (!current()) return
      }
    }
    link.active = true
    this.publish()
    if (current()) this.friends?.nearby(link,this.peer.id,candidate => current() && this.send(link,JSON.stringify(candidate)))
  }
  send(link, payload) {
    try {
      if (link.c.open && (!link.c.bufferSize || link.c.relay && link.c.bufferSize < maxLinks + 2)) {link.c.send(payload);return true}
    } catch { this.drop(link) }
  }
  publish() {
    let count = 0
    for (const link of this.links.values()) if (link.active) count++
    this.change(count)
  }
  tick() {
    const now = performance.now()
    if ((!this.peer.open || (!this.leader && !this.links.has(this.hub))) && now-this.started > 12000) {
      this.lost()
      return
    }
    for (const link of this.links.values()) {
      if (now-link.seen > 2.5*pulse) this.drop(link)
      else if (link.verified) this.send(link,'+')
    }
  }
  drop(link) {
    if (this.links.get(link.c.peer) !== link) return
    this.links.delete(link.c.peer)
    this.friends?.offline(link)
    link.c.close()
    if (link.c.peer === this.hub) this.lost()
    else if (link.active) this.publish()
  }
  lost() {
    this.close()
    this.retry()
  }
  close() {
    const peer = this.peer
    this.peer = null
    clearInterval(this.timer)
    for (const link of this.links.values()) this.friends?.offline(link)
    this.links.clear()
    peer?.destroy()
    this.change(0)
  }
}

export function installPresence(friends,enabled=()=>true,group=()=>undefined,world=()=>false,visits) {
  const get = id => document.getElementById(id)
  const online = get('online')
  const menu = document.createElement('span')
  menu.id = 'menuOnline'
  online.append(menu)
  const waiting = document.createElement('span')
  waiting.id = 'waitOnline'
  get('lanLabel')?.after(waiting)
  const badges = [menu,get('lanOnline'),waiting].filter(Boolean)
  for (const badge of badges) {
    badge.classList.add('nearby-count')
    badge.setAttribute('role','status')
  }
  function display(count) {
    for (const badge of badges) {
      badge.hidden = !count
      badge.textContent = count ? count + ' online' : ''
    }
    online.setAttribute('aria-label',world()?'Join global room'+(count?', '+count+' online':''):count?'Online, '+count+' nearby':'Online')
  }
  display(0)
  let phase, paired, pageHidden = false, session, controller, retry, failures = 0
  function stop() {
    clearTimeout(retry)
    retry=undefined
    controller?.abort()
    controller = null
    session?.close()
    session = null
    failures = 0
  }
  const retryDelay=()=>Math.min(60000,1500 * 2 ** Math.min(failures++,6)) + Math.random()*1300
  async function start() {
    retry=undefined
    const job = controller = new AbortController()
    const again = delay => {
      if (job.signal.aborted) return
      retry = setTimeout(start,delay)
    }
    try {
      const [scope,{Peer}] = await Promise.all([lanScope(group(),job.signal,world()), world()?{}:import('peerjs')])
      if (job.signal.aborted) return
      if(scope.world){
        let counter,circle,redial,recount,closed=false
        const dial=()=>{
          if(closed||job.signal.aborted||!friends?.size)return
          circle=new NearbyPlayers(null,scope.id,()=>{},()=>{
            if(!closed&&!job.signal.aborted)redial=setTimeout(dial,8000+Math.random()*3000)
          },friends,scope)
        }
        function stopCount(){
          clearTimeout(recount)
          recount=undefined
          const old=counter
          counter=null
          old?.destroy()
          display(0)
        }
        const close=()=>{
          if(closed)return
          closed=true
          clearTimeout(redial)
          circle?.close()
          stopCount()
        }
        // A badge outage must not tear down the separate friend links and
        // discard invitations. Retry only the counter, within this session.
        function countFailed(){
          stopCount()
          if(!closed&&!paired)recount=setTimeout(()=>{recount=undefined;count()},retryDelay())
        }
        function count(immediate=false){
          if(closed)return
          if(immediate){clearTimeout(recount);recount=undefined}
          // An admitted guest and a host are already counted by the relay.
          if(paired){
            stopCount()
          }else if(!counter&&recount===undefined){
            let current
            try{current=counter=new Bridge(scope,'u'+randomWire().slice(0,16),'count')}
            catch{countFailed();return}
            if(visits)observeVisits(current,visits,()=>!closed&&current===counter&&!job.signal.aborted)
            current.on('disconnected',()=>{if(current===counter)countFailed()})
            current.on('error',()=>{if(current===counter)countFailed()})
            current.on('count',n=>{if(current===counter){failures=0;display(n)}})
          }
        }
        session={close,count}
        count()
        dial()
        return
      }
      session = new NearbyPlayers(Peer,scope.id,count => {
        if (count) failures = 0
        display(count)
      },() => again(retryDelay()),friends,scope)
    } catch { if(!job.signal.aborted)again(retryDelay()) }
  }
  function refresh() {
    const lan = phase === 'room' && (!paired||friends?.size>0) && get('methodLan')?.getAttribute('aria-pressed') === 'true'
    if (pageHidden || document.hidden || !navigator.onLine || (!(phase === 'menu' && enabled()) && !lan)) stop()
    else if (!controller) start()
    else session?.count?.()
  }
  const visibility = new AbortController()
  const options = {signal:visibility.signal}
  document.addEventListener('visibilitychange',refresh,options)
  window.addEventListener('pagehide',() => { pageHidden = true;stop() },options)
  window.addEventListener('pageshow',() => { pageHidden = false;refresh() },options)
  window.addEventListener('offline',stop,options)
  window.addEventListener('online',refresh,options)
  // A transient discovery failure should not make a returning friend wait a
  // full backoff interval. Never tear down a healthy direct connection.
  get('lanRefresh')?.addEventListener('click',()=>{
    if(retry!==undefined){stop();refresh()}
    else session?.count?.(true)
  },options)
  const method = new MutationObserver(refresh)
  if (get('methodLan')) method.observe(get('methodLan'),{attributeFilter:['aria-pressed']})
  return {
    networkChanged(){visits?.update(null);stop();refresh()},
    update(next,connected = false) {
      phase = next
      paired = connected
      refresh()
    },
    destroy() {
      method.disconnect()
      visibility.abort()
      stop()
    }
  }
}
