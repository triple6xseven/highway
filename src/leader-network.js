import {globalPassSuffix} from './mountain-contract.js'
import {ghostMax,readTape} from './world-ghost.js'

const base=import.meta.env?.VITE_HIGHWAY_RECORDS||'https://highway-link.triple6xseven.workers.dev/records-v1'
const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)

// Slow uploads never delay the score. Only a winning finish receives a
// grant. Keep the grant out of URLs, logs, storage and all game packets.
export async function boardRequest(id,score,tape,uploaded,official=false){
  const url=base+'/'+id
  const r=await fetch(url+'?scope=all&group=handling'+(official?'&official=1':'')+(score&&tape?'&capture=1':''),{
    ...score&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(score)},
    signal:AbortSignal.timeout(6000),cache:'no-store'
  })
  if(!r.ok)throw Error('Standings unavailable')
  const data=await r.json()
  if(tape&&uuid(data.grant)){
    const grant=data.grant
    delete data.grant
    fetch(url+'?ghost=put',{method:'POST',body:tape,signal:AbortSignal.timeout(10000),
      headers:{'X-Run':grant,'Content-Type':'application/octet-stream'}})
      .then(async r=>{if(r.ok)uploaded?.((await r.json()).ghosts)})
      .catch(()=>{}) // A score stands even if the driver leaves while uploading.
  }
  return data
}

// The server removes the tape of a displaced leader. When a table is
// showing that old winner, retry the current title once, not the old URL.
export class RetiredRecording extends Error {
  constructor(status){super('Recording unavailable');this.status=status}
}

export async function watchLeaderWithRefresh(initial,{download,refresh,current}){
  if(!current())return
  try{
    const tape=await download(initial)
    if(current())return tape
  }catch(error){
    if(!current())return
    if(!(error instanceof RetiredRecording))throw error
    const replacement=await refresh()
    if(!current())return
    if(!replacement?.id||replacement.id===initial.id)throw error
    const tape=await download(replacement)
    if(current())return tape
  }
}

export async function downloadLeader(id,key,film,leader){
  if(!uuid(film)||!leader)throw Error('No recording yet')
  const [kind,,,course,...version]=id.split('/')
  let layout
  if(key!=='value'){
    if(globalPassSuffix(kind,Number(course))!==[course,...version].join('/'))throw Error('Incompatible recording')
    if(version.length)layout=Number(version[0].slice('layout'.length))
  }
  const url=base+'/'+id+'?ghost='+key+'&id='+film
  const r=await fetch(url,{signal:AbortSignal.timeout(9000),cache:'no-store'})
  if(r.status===404||r.status===410){
    void r.body?.cancel().catch(()=>{})
    throw new RetiredRecording(r.status)
  }
  if(!r.ok||!r.body||Number(r.headers.get('Content-Length'))>ghostMax){
    void r.body?.cancel().catch(()=>{})
    throw Error('Recording unavailable')
  }
  // Content-Length is optional and can describe the encoded, not decoded,
  // body. Enforce the replay budget while reading without retaining chunks.
  const reader=r.body.getReader(),bytes=new Uint8Array(ghostMax)
  let size=0
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      if(value.byteLength>ghostMax-size){
        void reader.cancel().catch(()=>{})
        throw Error('Recording unavailable')
      }
      bytes.set(value,size)
      size+=value.byteLength
    }
  }finally{reader.releaseLock()}
  const tape=readTape(bytes.buffer.slice(0,size),kind,key==='value'?null:+course,leader,layout)
  if(!tape)throw Error('Incompatible recording')
  return {...tape,id:film,key}
}
