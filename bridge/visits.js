// Server time only. Store one sealed nickname per installation and scope.
// Never retain the write capability or include it in a roster.
const lifetime=7*86400000
const limit=24
const encoder=new TextEncoder()
const key='recent-v1'
export const expire=(rows,now)=>rows.filter(r=>r[2]>now-lifetime).slice(0,limit)
export function applyVisit(rows,id,value,now){
  const next=expire(rows,now).filter(r=>r[0]!==id)
  if(value)next.unshift([id,value,now])
  return next.slice(0,limit)
}
function store(storage,rows){
  if(rows.length)storage.kv.put(key,rows)
  else storage.kv.delete(key)
}
export async function prune(storage){
  const rows=expire(storage.kv.get(key)??[],Date.now())
  store(storage,rows)
  if(rows.length)await storage.setAlarm(rows.at(-1)[2]+lifetime)
}
export async function visit(storage,msg){
  if(!Array.isArray(msg)||msg.length!==3||msg[0]!=='visit')return
  const [,token,value]=msg
  if(typeof token!=='string'||!/^[a-f0-9]{32}$/.test(token)||typeof value!=='string'||
    value&&(!/^[A-Za-z0-9+/]{38,114}={0,2}$/.test(value)||value.length%4))return
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode(token))
  const id=Array.from(new Uint8Array(digest,0,16),b=>b.toString(16).padStart(2,'0')).join('')
  // Reads and replacement below run synchronously in the SQLite object.
  const now=Date.now(),current=storage.kv.get(key)??[]
  const next=applyVisit(current,id,value,now)
  const changed=!!value||next.length!==current.length
  if(changed){
    store(storage,next)
    if(!current.length&&next.length)await storage.setAlarm(now+lifetime)
  }
  return {rows:next,changed}
}
