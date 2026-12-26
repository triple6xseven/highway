import {Bridge} from './link/bridge.js'
import {mountainRoutes} from './mountain-contract.js'

// A temporary private channel, not a multiplayer room. The scope locates
// the relay; the independently random secret authenticates both peers.
const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('')
const token=/^[a-f0-9]{32}$/
const proofPattern=/^[a-f0-9]{64}$/
// Only routes qualified by the 102-scenario test are admitted. A future
// route must earn its own fixture before it becomes remotely selectable.
export const labRoutes=Object.freeze(mountainRoutes.filter(r=>r.index>=0&&r.index<17))
const routes=new Set(labRoutes.map(r=>r.index))
const stations=new Set([220,1500,2100])
// The residency probe mirrors the published browser fixture; no arbitrary
// remote coordinate or custom sweep enters the protocol.
export const labSweepStations=Object.freeze([220,360,520,720,920,1120,1320,1520,1720,1920,2120,2250,1120,220,2250])
const encoder=new TextEncoder()
export const inviteCode=()=>hex(16)+hex(16)+(Math.floor(Date.now()/1000)+300).toString(16).padStart(8,'0')
export function parseInvite(raw,wall=Date.now()){
  const code=typeof raw==='string'?raw.trim().toLowerCase():''
  if(!/^[a-f0-9]{72}$/.test(code))return null
  const expires=Number.parseInt(code.slice(64),16)*1000
  if(expires<=wall||expires-wall>330000)return null
  return {scope:code.slice(0,32),secret:code.slice(32,64),expires}
}
export function scenario(value){
  if(!value||typeof value!=='object'||!['city','standalone'].includes(value.mode)||!routes.has(value.route)||!stations.has(value.station))return null
  return {mode:value.mode,route:value.route,station:value.station}
}
export const manualDurations=Object.freeze([250,500,1000,2000])
export const physicsTests=Object.freeze(['brake','slalom','drift','pulse','city-drift'])
const unit=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1
export function manualControl(value){
  if(!value||typeof value!=='object'||!Number.isFinite(value.steer)||Math.abs(value.steer)>1||
    !unit(value.throttle)||!unit(value.brake)||!unit(value.handbrake))return null
  return {steer:value.steer,throttle:value.throttle,brake:value.brake,handbrake:value.handbrake}
}
export function command(value){
  if(!value||value.type!=='command'||!Number.isSafeInteger(value.seq)||value.seq<=0||value.seq>10000)return null
  if(value.action==='stop'||value.action==='status')return {seq:value.seq,action:value.action}
  const target=scenario(value.scenario)
  if(!target)return null
  if(value.action==='manual'){const control=manualControl(value.control);return control&&manualDurations.includes(value.durationMs)?{seq:value.seq,action:'manual',scenario:target,control,durationMs:value.durationMs}:null}
  if(value.action==='physics')return physicsTests.includes(value.test)&&(value.test!=='city-drift'||target.mode==='city')?{seq:value.seq,action:'physics',scenario:target,test:value.test}:null
  return ['prepare','run','sweep'].includes(value.action)&&target?{seq:value.seq,action:value.action,scenario:{...target,station:value.action==='sweep'?220:target.station}}:null
}
async function proof(secret,scope,channel,deviceNonce,operatorNonce,role,build){
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const result=await crypto.subtle.sign('HMAC',key,encoder.encode(['highway-device-lab-v1',scope,channel,deviceNonce,operatorNonce,role,build].join('|')))
  return Array.from(new Uint8Array(result),n=>n.toString(16).padStart(2,'0')).join('')
}
function same(a,b){
  if(typeof a!=='string'||!proofPattern.test(a)||typeof b!=='string'||a.length!==b.length)return false
  let diff=0
  for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
const safeJSON=raw=>{try{return typeof raw==='string'&&raw.length<=8192?JSON.parse(raw):null}catch{return null}}

// No socket, timer, or credential exists before a local explicit start.
// Phone authority is granted only after both proofs and a separate Allow.
export function remoteSession({onState=()=>{},onCommand=()=>{},onMessage=()=>{},canAllow=()=>true,
  factory=(scope,wire)=>new Bridge(scope,wire,'Device lab'),now=()=>performance.now(),ttl=300000,build='local'}={}){
  const usedScopes=new Set()
  let role='',state='idle',bridge,channel,credentials,code='',epoch=0,expires=0,heartbeat,lastPeer=0,seq=0,pending=0,deviceNonce='',operatorNonce=''
  function change(next,reason=''){state=next;onState({role,state,reason,code:role==='operator'&&next==='waiting'?code:''})}
  function stop(reason='Stopped',notify=true){
    if(state==='idle'||state==='closed')return
    const old=channel,owner=bridge
    epoch++;state='closed';credentials=null;code='';channel=bridge=null;pending=0
    clearInterval(heartbeat);heartbeat=null
    if(notify&&old?.open)try{old.send(JSON.stringify({type:'close'}))}catch{}
    // Revoke authority before any async send, socket closure, or callback.
    owner?.destroy()
    change('closed',reason)
  }
  function live(ticket=epoch){return ticket===epoch&&state!=='closed'&&state!=='idle'&&now()<expires}
  function send(value){
    if(!live()||!channel?.open){stop('Link expired');return false}
    try{channel.send(JSON.stringify(value));return true}catch{stop('Link unavailable');return false}
  }
  function newLink(invite,side){
    const value=parseInvite(invite);if(!value||side==='device'&&usedScopes.has(value.scope))return false
    stop('Replaced',false)
    role=side;credentials=value;code=invite;seq=pending=0;channel=null
    const ticket=++epoch
    expires=now()+Math.min(ttl,value.expires-Date.now());lastPeer=now()
    change(side==='operator'?'connecting':'pairing')
    const scope={id:value.scope,tag:'device-lab-v1:'+value.scope,world:false}
    try{bridge=factory(scope,side==='operator'?'r0':'g'+hex(12))}catch{stop('Connection unavailable',false);return false}
    bridge.on('error',()=>{if(live(ticket))stop('Connection failed',false)})
    bridge.on('disconnected',()=>{if(live(ticket))stop('Disconnected',false)})
    bridge.on('open',()=>{
      if(!live(ticket))return
      if(side==='operator'){change('waiting');return}
      if(side==='device'){
        const c=bridge.dial('r0')
        if(!c)stop('Controller unavailable',false)
        else bind(c,ticket)
      }
    })
    bridge.on('connection',c=>{
      if(!live(ticket)||side!=='operator'||channel||!/^g[a-f0-9]{24}$/.test(c.peer)){c.close();return}
      bind(c,ticket)
    })
    heartbeat=setInterval(()=>{
      if(!live(ticket)){stop('Session expired',false);return}
      if(state==='active'){
        if(now()-lastPeer>6000){stop('Controller timed out',false);return}
        if(role==='operator')send({type:'ping'})
      }
    },1000)
    return true
  }
  function bind(c,ticket){
    channel=c
    c.on('open',()=>{
      if(!live(ticket)||c!==channel){c.close();return}
      if(role==='device'){deviceNonce=hex(16);send({type:'hello',nonce:deviceNonce,build})}
    })
    c.on('close',()=>{if(c===channel&&live(ticket))stop('Connection closed',false)})
    let messages=Promise.resolve(),queued=0
    async function receive(raw){
      if(!live(ticket)||c!==channel)return
      const msg=safeJSON(raw)
      if(!msg||typeof msg!=='object'){stop('Invalid message');return}
      try{
        if(role==='operator'&&state==='waiting'&&msg.type==='hello'&&token.test(msg.nonce)&&msg.build===build){
          deviceNonce=msg.nonce;operatorNonce=hex(16);change('authenticating')
          const value=await proof(credentials.secret,credentials.scope,c.key,deviceNonce,operatorNonce,'operator',build)
          if(live(ticket)&&c===channel)send({type:'challenge',nonce:operatorNonce,proof:value,build})
        }else if(role==='device'&&state==='pairing'&&msg.type==='challenge'&&token.test(msg.nonce)&&msg.build===build){
          operatorNonce=msg.nonce;change('authenticating')
          const args=[credentials.secret,credentials.scope,c.key,deviceNonce,operatorNonce]
          const expected=await proof(...args,'operator',build)
          if(!live(ticket)||c!==channel)return
          if(!same(msg.proof,expected)){stop('Invalid pairing proof',false);return}
          const answer=await proof(...args,'device',build)
          if(!live(ticket)||c!==channel)return
          change('consent');send({type:'proof',proof:answer})
        }else if(role==='operator'&&state==='authenticating'&&msg.type==='proof'){
          const expected=await proof(credentials.secret,credentials.scope,c.key,deviceNonce,operatorNonce,'device',build)
          if(!live(ticket)||c!==channel)return
          if(!same(msg.proof,expected)){stop('Invalid pairing proof',false);return}
          change('consent')
        }else if(role==='operator'&&state==='consent'&&msg.type==='allow'){
          lastPeer=now();change('active')
        }else if(state==='active'){
          if(msg.type==='close'){stop('Peer stopped',false);return}
          if(role==='device'){
            if(msg.type==='ping'){lastPeer=now();send({type:'pong'});return}
            const cmd=command(msg)
            if(!cmd){stop('Unsupported command');return}
            if(cmd.seq<=seq){send({type:'receipt',seq:cmd.seq,status:'duplicate'});return}
            if(cmd.seq!==seq+1){stop('Sequence mismatch');return}
            seq=cmd.seq
            if(cmd.action==='stop'){stop('Controller stopped');return}
            if(!canAllow()){stop('Local conditions changed');return}
            onCommand(cmd)
          }else{
            if(msg.type==='pong'){lastPeer=now();return}
            if(msg.seq!==pending||!pending){stop('Unexpected receipt sequence');return}
            if(msg.type==='receipt'&&['complete','rejected','aborted','duplicate'].includes(msg.status)){pending=0;onMessage(msg)}
            else if(msg.type==='progress')onMessage(msg)
            else stop('Unsupported receipt')
          }
        }else if(msg.type==='close')stop('Peer stopped',false)
        else stop('Unexpected pairing message',false)
      }catch{if(live(ticket))stop('Pairing failed',false)}
    }
    c.on('data',raw=>{
      if(!live(ticket)||c!==channel)return
      // Bridge emits decrypted frames synchronously; handlers can await
      // HMAC. Preserve packet order and cap outstanding application work.
      if(queued>=24){stop('Too many messages',false);return}
      queued++
      messages=messages.then(()=>receive(raw)).catch(()=>{if(live(ticket))stop('Protocol failed',false)}).finally(()=>queued--)
    })
  }
  return {
    operator(){const invite=inviteCode();return newLink(invite,'operator')?invite:null},
    join:invite=>newLink(invite,'device'),
    allow(){if(role!=='device'||state!=='consent'||!live()||!canAllow())return false
      usedScopes.add(credentials.scope)
      if(usedScopes.size>16)usedScopes.delete(usedScopes.values().next().value)
      lastPeer=now();change('active');return send({type:'allow'})},
    issue(action,target,parameters={}){
      if(role!=='operator'||state!=='active'||!live()||pending&&action!=='stop')return false
      const cmd=command({type:'command',seq:seq+1,action,scenario:target,control:parameters.control,durationMs:parameters.durationMs,test:parameters.test})
      if(!cmd)return false
      seq=cmd.seq;pending=seq;return send({type:'command',...cmd})
    },
    receipt(seq,status,data={}){return role==='device'&&state==='active'&&send({type:'receipt',seq,status,data})},
    progress(seq,data){return role==='device'&&state==='active'&&send({type:'progress',seq,data})},
    stop,get state(){return state},get role(){return role},get active(){return state==='active'&&live()}
  }
}
