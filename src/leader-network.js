import {ghostMax,readTape} from './world-ghost.js'

const base=import.meta.env?.VITE_HIGHWAY_RECORDS||'https://highway-link.triple6xseven.workers.dev/records-v1'
const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)

// Slow uploads never delay the score. Only a winning finish receives a
// grant. Keep the grant out of URLs, logs, storage and all game packets.
export async function boardRequest(id,score,tape,uploaded){
  const url=base+'/'+id
  const r=await fetch(url+'?scope=all&group=handling'+(score&&tape?'&capture=1':''),{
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

export async function downloadLeader(id,key,film,leader){
  if(!uuid(film)||!leader)throw Error('No recording yet')
  const url=base+'/'+id+'?ghost='+key+'&id='+film
  const r=await fetch(url,{signal:AbortSignal.timeout(9000),cache:'no-store'})
  if(!r.ok||Number(r.headers.get('Content-Length'))>ghostMax)throw Error('Recording unavailable')
  const [kind,,,course]=id.split('/')
  const tape=readTape(await r.arrayBuffer(),kind,key==='value'?null:+course,leader)
  if(!tape)throw Error('Incompatible recording')
  return {...tape,id:film,key}
}
