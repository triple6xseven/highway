import {movementBlocked} from './party.js'

// Manual signalling for the game's single data channel. Only the variable
// fields of an application-only SDP travel in the QR code. Never treat a scan
// as arbitrary SDP, a URL, or a request for media tracks.
const maxCandidates=10
const maxCode=1400
const maxMessage=8192
const label='highway-v1'
const badCode='Invalid game code. Scan the other screen again.'
const timedOut='No link. Check the hotspot and local network access, then try again.'

function check(ok,message=badCode){
  if(!ok)throw new Error(message)
}
const number=(s,max)=>/^\d{1,10}$/.test(s) && Number(s)<=max
const port=s=>number(s,65535) && Number(s)>0
function address(host){
  if(/^[a-z0-9-]{1,63}\.local$/i.test(host))return true
  if(host.includes(':') && /^[0-9a-f:.]{2,45}$/i.test(host)){
    try{return !!new URL('http://['+host+']/').hostname}catch{return false}
  }
  return host.split('.').length===4 && host.split('.').every(octet=>number(octet,255))
}

const safe=s=>s.replaceAll('+','-').replaceAll('/','_')
const raw=s=>s.replaceAll('-','+').replaceAll('_','/')
function compact(line){
  const [,component,proto,priority,host,p,,kind,...extra]=line.trim().split(/\s+/)
  if(component!=='1'||!['host','srflx'].includes(kind))return
  const tcp=extra.indexOf('tcptype')
  const transport=proto.toLowerCase()==='udp'?'u':tcp>=0?extra[tcp+1]:null
  if(!transport||!address(host)||!port(p)||!number(priority,4294967295))return
  return [kind==='host'?'h':'s',transport,priority,host,p].join(',')
}
function expand(fields,index){
  const [kind,proto,priority,host,p,...extra]=fields.split(',')
  check(!extra.length && ['h','s'].includes(kind) && ['u','passive','active','so'].includes(proto))
  check(port(p) && address(host) && number(priority,4294967295))
  const tcp=proto!=='u'
  const type=kind==='h'?'host':'srflx raddr 0.0.0.0 rport 0'
  return 'a=candidate:'+index+' 1 '+(tcp?'tcp':'udp')+' '+priority+' '+host+' '+p+
    ' typ '+type+(tcp?' tcptype '+proto:'')
}

export function packSignal(description,key,late=[]){
  const lines=description.sdp.split(/\r?\n/)
  const read=(name,alt='')=>lines.find(l=>l.startsWith(name))?.slice(name.length)??alt
  const hash=read('a=fingerprint:sha-256 ').replaceAll(':','')
  check(/^[0-9a-f]{64}$/i.test(hash),'This browser does not support this game link.')
  const fingerprint=safe(btoa(String.fromCharCode(...hash.match(/../g).map(x=>parseInt(x,16)))).slice(0,-1))
  const candidates=new Set()
  for(const line of [...lines,...late]){
    if(!/^(a=)?candidate:/.test(line))continue
    const c=compact(line)
    if(c)candidates.add(c)
  }
  check(candidates.size,'No network address. Connect both phones to the same hotspot and allow local network access.')
  // Keep UDP ahead of optional TCP fallbacks on multi-interface devices.
  const sorted=[...candidates].sort((a,b)=>Number(b[2]==='u')-Number(a[2]==='u'))
  const prefix=description.type==='offer'?'HW1O.':'HW1A.'
  const code=[prefix+key,safe(read('a=ice-ufrag:')),safe(read('a=ice-pwd:')),fingerprint,
    read('a=mid:'),read('a=setup:'),read('a=sctp-port:'),read('a=max-message-size:','65536'),
    ...sorted.slice(0,maxCandidates)].join('~')
  unpackSignal(code,description.type)
  return code
}

export function unpackSignal(text,type,expectedKey){
  // Messengers sometimes escape tildes, mark strikethrough with doubled
  // separators, or wrap the text mid-field. Validate every recovered field.
  check(typeof text==='string' && text.length<=maxCode*2)
  const cleaned=text.trim().replace(/[\s\u200B-\u200D\uFEFF]/gu,'')
    .replace(/\\~/g,'~').replace(/~{2,}/g,'~')
  check(cleaned.length<=maxCode)
  const [header,user,password,hash,mid,setup,sctp,limit,...candidates]=cleaned.split('~')
  const offer=type==='offer'
  check(header.startsWith(offer?'HW1O.':'HW1A.'),offer?
    'Scan the room code on the host phone.':'Scan the reply code on the joining phone.')
  const key=header.slice(5)
  check(/^[0-9a-f]{16}$/.test(key))
  check(!expectedKey||expectedKey===key,'That reply is for a different room.')
  check(/^[A-Za-z0-9_-]{4,256}$/.test(user) && /^[A-Za-z0-9_-]{22,256}$/.test(password))
  check(/^[A-Za-z0-9_-]{43}$/.test(hash) && /^[a-zA-Z0-9_-]{1,24}$/.test(mid))
  check(offer?setup==='actpass':setup==='active'||setup==='passive')
  check(port(sctp) && number(limit,4294967295) && candidates.length>0 && candidates.length<=maxCandidates)
  const fingerprint=Array.from(atob(raw(hash)+'='),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join(':').toUpperCase()
  const sdp=['v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE '+mid,
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
    ...candidates.map(expand),'a=ice-ufrag:'+raw(user),'a=ice-pwd:'+raw(password),
    'a=fingerprint:sha-256 '+fingerprint,'a=setup:'+setup,'a=mid:'+mid,
    'a=sctp-port:'+sctp,'a=max-message-size:'+limit,''].join('\r\n')
  return {key,description:{type,sdp}}
}

// Some mobile engines deliver candidates before localDescription reflects
// them. Collect both sources and cap waits for STUN on an offline hotspot.
function gather(pc,signal){
  return new Promise((resolve,reject)=>{
    const extra=[]
    function finish(){
      clearTimeout(timer)
      clearTimeout(finalTimer)
      pc.onicecandidate=pc.onicegatheringstatechange=null
      signal.removeEventListener('abort',finish)
      if(signal.aborted)reject(new Error('Room closed.'))
      else resolve(extra)
    }
    const timer=setTimeout(()=>{
      if(extra.length||pc.localDescription?.sdp.includes('a=candidate:'))finish()
    },1600)
    const finalTimer=setTimeout(finish,4200)
    pc.onicecandidate=event=>{
      if(!event.candidate)finish()
      else if(event.candidate.candidate)extra.push(event.candidate.candidate)
    }
    pc.onicegatheringstatechange=()=>{
      if(pc.iceGatheringState==='complete')finish()
    }
    signal.addEventListener('abort',finish,{once:true})
    if(signal.aborted||pc.iceGatheringState==='complete')finish()
  })
}

export class Peer {
  constructor({onMessage=()=>{},onOpen=()=>{},onClose=()=>{}}={}){
    this.onMessage=onMessage
    this.onOpen=onOpen
    this.onClose=onClose
  }
  get connected(){
    return !!this.pc&&this.channel?.readyState==='open'
  }
  close(){
    clearTimeout(this.handshakeTimer)
    clearTimeout(this.iceTimer)
    this.handshakeTimer=this.iceTimer=undefined
    this.abort?.abort()
    const {pc,channel}=this
    this.pc=this.channel=this.key=this.abort=null
    channel?.close()
    pc?.close()
  }
  closed(pc,message){
    if(pc!==this.pc)return
    this.close()
    this.onClose(message)
  }
  attach(pc,channel){
    if(this.pc!==pc||this.channel||channel.label!==label){channel.close();return}
    this.channel=channel
    const close=()=>this.closed(pc,'The other player disconnected.')
    channel.onclose=channel.onerror=close
    channel.onopen=()=>{
      if(this.pc!==pc)return
      clearTimeout(this.handshakeTimer)
      this.onOpen()
    }
    channel.onmessage=({data})=>{
      if(this.pc!==pc)return
      if(typeof data!=='string'||data.length>maxMessage){close();return}
      let message
      try{message=JSON.parse(data)}catch{close();return}
      if(message && typeof message==='object')this.onMessage(message)
    }
  }
  async start(key,remote){
    this.close()
    check(typeof RTCPeerConnection==='function','WebRTC unavailable. Open the game in Safari or Chrome.')
    const iceServers=navigator.onLine===false?[]:[{urls:'stun:stun.l.google.com:19302'}]
    const pc=this.pc=new RTCPeerConnection({iceServers})
    const abort=this.abort=new AbortController()
    this.key=key
    const watch=()=>{
      if(this.pc!==pc)return
      // ICE-only browsers may recover straight to "completed", without
      // emitting "connected" on the way back from a brief network drop.
      const state=pc.connectionState||pc.iceConnectionState
      if(state==='failed'||state==='closed'||pc.iceConnectionState==='failed')this.closed(pc,timedOut)
      else if(state==='disconnected'){
        // Keep the handshake deadline independent of the current outage.
        // ICE and connection-state events can both report the same drop.
        this.iceTimer??=setTimeout(()=>this.closed(pc,timedOut),8000)
      }else if(state==='connected'||state==='completed'){
        clearTimeout(this.iceTimer)
        this.iceTimer=undefined
      }
    }
    pc.onconnectionstatechange=pc.oniceconnectionstatechange=watch
    try {
      if(remote){
        pc.ondatachannel=e=>this.attach(pc,e.channel)
        await pc.setRemoteDescription(remote)
      }else this.attach(pc,pc.createDataChannel(label))
      const desc=await (remote?pc.createAnswer():pc.createOffer())
      await pc.setLocalDescription(desc)
      const late=await gather(pc,abort.signal)
      check(this.pc===pc,'Room closed.')
      const code=packSignal(pc.localDescription,key,late)
      this.handshakeTimer=setTimeout(()=>this.closed(pc,timedOut),remote?75000:180000)
      return code
    }catch(error){
      if(this.pc===pc)this.close()
      throw error
    }
  }
  async offer(){
    const key=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
    return this.start(key)
  }
  async answer(code){
    const {key,description}=unpackSignal(code,'offer')
    return this.start(key,description)
  }
  async accept(code){
    const pc=this.pc
    check(pc?.signalingState==='have-local-offer','Create a room first.')
    const {description}=unpackSignal(code,'answer',this.key)
    // Keep the offer's original lifetime if the browser rejects this reply.
    await pc.setRemoteDescription(description)
    check(this.pc===pc,'Room closed.')
    clearTimeout(this.handshakeTimer)
    if(this.channel?.readyState!=='open')this.handshakeTimer=setTimeout(()=>this.closed(pc,timedOut),25000)
  }
  send(payload){
    const channel=this.channel
    if(channel?.readyState!=='open')return false
    const bytes=channel.bufferedAmount
    if(bytes>65536||movementBlocked(0,bytes,payload))return false
    try{
      const data=JSON.stringify(payload)
      if(!data||data.length>maxMessage)return false
      channel.send(data)
      return true
    }catch{return false}
  }
}
