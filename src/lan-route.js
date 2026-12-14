import {networkKey} from './network-key.js'

// A second router may not carry .local names between its two interfaces.
// Keep host candidates first and let ICE negotiate a direct, mapped path
// when the two browsers cannot route the host address. No relay by default.
export function directConfig(){
  return {iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}
}

export function homeWord(input){
  if(typeof input!=='string')return ''
  const word=input.trim().toUpperCase()
  return /^[A-Z0-9]{3,16}$/.test(word)?word:''
}

// Separate the directory ID from its membership hint. Neither a public
// gateway nor a shared name proves who the other driver is. Manual rooms
// keep explicit host admission, and friendship still uses its own key.
export async function lanScope(group,signal,world=false){
  if(signal?.aborted)throw new DOMException('Search stopped','AbortError')
  const word=homeWord(group)
  let key
  if(world||word){
    const text=new TextEncoder().encode((world?'highway:world:v1|':'highway:home:v1|')+word)
    const digest=await crypto.subtle.digest('SHA-256',text)
    key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  }else key=await networkKey(signal)
  if(signal?.aborted)throw new DOMException('Search stopped','AbortError')
  return {id:key.slice(0,32),tag:key.slice(32),shared:!!word,world}
}

export function pathType(local,remote){
  if(local==='host'&&(remote==='host'||remote==='prflx'))return 'local'
  const allowed=type=>type==='host'||type==='prflx'||type==='srflx'
  return allowed(local)&&allowed(remote)?'routed':''
}

// Inspect types only. Do not retain, log or render the endpoints.
export async function selectedPath(pc){
  try{
    const pair=pc.sctp?.transport?.iceTransport?.getSelectedCandidatePair?.()
    if(pair)return pathType(pair.local?.type,pair.remote?.type)
    const stats=await pc.getStats()
    let selected,nominated
    stats.forEach(r=>{
      if(r.type==='transport'&&r.selectedCandidatePairId)selected=r.selectedCandidatePairId
      if(r.type==='candidate-pair'&&r.nominated&&r.state==='succeeded')nominated=r
    })
    const active=selected?stats.get(selected):nominated
    if(active?.state==='succeeded')return pathType(stats.get(active.localCandidateId)?.candidateType,stats.get(active.remoteCandidateId)?.candidateType)
  }catch{}
  return ''
}
