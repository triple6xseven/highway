import {filmMax,unpackGhostFilm,packGhostFilm,capturedFinish} from './ghost-finish.js'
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
    // Old workers issue the same scoring grant without the capability.
    // Never spend that grant on a format they cannot validate.
    const look=capturedFinish(tape),film=data.appearanceFormat===1&&look&&packGhostFilm(tape,look)
    const put=card=>fetch(url+'?ghost=put'+(card?'&appearance=1':''),{method:'POST',body:card||tape,
      signal:AbortSignal.timeout(10000),headers:{'X-Run':grant,'Content-Type':'application/octet-stream'}})
    put(film).then(r=>film&&(r.status===400||r.status===413)?put(null):r)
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
  const url=base+'/'+id+'?ghost='+key+'&id='+film+'&appearance=1'
  const r=await fetch(url,{signal:AbortSignal.timeout(9000),cache:'no-store'})
  if(r.status===404||r.status===410){
    void r.body?.cancel().catch(()=>{})
    throw new RetiredRecording(r.status)
  }
  if(!r.ok||!r.body||Number(r.headers.get('Content-Length'))>filmMax){
    void r.body?.cancel().catch(()=>{})
    throw Error('Recording unavailable')
  }
  // Content-Length is optional and can describe the encoded, not decoded,
  // body. Enforce the replay budget while reading without retaining chunks.
  const reader=r.body.getReader()
  let bytes=new Uint8Array(ghostMax),size=0
  try{
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      if(value.byteLength>filmMax-size){
        void reader.cancel().catch(()=>{})
        throw Error('Recording unavailable')
      }
      if(size+value.length>bytes.length){
        // Only a decorated film may exceed the original pose budget.
        // Pull the four-byte signature even when split across chunks.
        const magic=[71,65,70,49]
        if(!magic.every((v,i)=>v===(i<size?bytes[i]:value[i-size]))){
          void reader.cancel().catch(()=>{});throw Error('Recording unavailable')
        }
        const larger=new Uint8Array(filmMax)
        larger.set(bytes.subarray(0,size));bytes=larger
      }
      bytes.set(value,size)
      size+=value.byteLength
    }
  }finally{reader.releaseLock()}
  const packet=unpackGhostFilm(bytes.buffer.slice(0,size))
  const tape=packet&&readTape(packet.bytes,kind,key==='value'?null:+course,leader,layout)
  if(!tape)throw Error('Incompatible recording')
  return {...tape,appearance:packet.appearance,id:film,key}
}
