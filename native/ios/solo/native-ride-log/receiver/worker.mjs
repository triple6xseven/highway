// Reviewed candidate only. Delegate exactly this one write-only route; existing web inbox is untouched.
// No author identity/authentication claim; private reads remain behind the owner's existing D1 account.
export const maxBytes=65536
const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
const reply=(s,obj={})=>new Response(JSON.stringify(obj),{status:s,headers})
const hash=s=>typeof s==='string' && /^[a-f0-9]{40}$/.test(s)
const build=s=>typeof s==='string' && /^[1-9][0-9]{0,8}$/.test(s)
const rec=v=>v!==null && typeof v==='object' && !Array.isArray(v)
const tick=v=>Number.isSafeInteger(v) && v>=0
const cityKeys=new Set(('mode physicalScope diagnostics ticks cityRenderExtent cityResources metalAllocatedBytes cityLastPresentedTick cityRouteStop cityLastPhase cityStartup commandLatencyLastRun drawableAcquireLast60 frameBudgetLastRun frameTailLast60 requestedPresentationFPS cityHealthAtCopy cityRouteStopTrail').split(' '))
const tidalKeys=new Set(('schema build sourceRevision firstFrameDisplayed status committedTick renderExtent thermalState metalAllocatedBytes actualTicks counts discardedSeconds evictedPhysicsRefusals maxPresentedIntervalMs physicsRefusals presentedIntervalBuckets presentedIntervalSamples presentedIntervalUpperMs').split(' '))
export function nativeKind(o){
  if(!rec(o))return
  const d=o.diagnostics
  if(o.mode==='cityExpanded' && rec(d) && d.schema==='highway-native-city-preview-diagnostics-v1' &&
     hash(d.sourceRevision) && build(d.build) && tick(o.ticks) && Object.keys(o).every(k=>cityKeys.has(k)))return 'city'
  if(o.schema==='highway-tidal-live-v1' && hash(o.sourceRevision) && build(o.build) && tick(o.committedTick) &&
     rec(o.counts) && Array.isArray(o.physicsRefusals) && o.physicsRefusals.length<=12 &&
     Object.keys(o).every(k=>tidalKeys.has(k)))return 'tidal'
}
async function bounded(body,length){
  if(!body)throw 400
  const reader=body.getReader(),data=new Uint8Array(length)
  let used=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      if(value.byteLength>length-used){await reader.cancel();throw 413}
      data.set(value,used);used+=value.byteLength
    }
    if(used!==length)throw 400
    return new TextDecoder('utf-8',{fatal:true}).decode(data)
  }finally{reader.releaseLock()}
}
export async function nativeRide(request,env){
  const u=new URL(request.url)
  if(u.pathname!=='/v1/native-ride'||env.NATIVE_RIDE_ENABLED!=='1')return reply(404)
  if(u.protocol!=='https:'||u.host!=='highway-rides.triple6xseven.workers.dev'||u.search)return reply(404)
  if(request.method!=='POST')return reply(405)
  // Browser CORS is not native auth; offer neither CORS nor credential-bearing requests.
  if(['Origin','Cookie','Authorization'].some(h=>request.headers.has(h)))return reply(403)
  if(request.headers.get('Content-Type')!=='application/json')return reply(415)
  if(request.headers.has('Content-Encoding'))return reply(415)
  const id=request.headers.get('X-Ride-Receipt')||''
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))return reply(400)
  const len=Number(request.headers.get('Content-Length'))
  if(!Number.isSafeInteger(len)||len<1)return reply(411)
  if(len>maxBytes)return reply(413)
  const ip=request.headers.get('CF-Connecting-IP')
  if(!ip||!env.NATIVE_RIDE_LIMIT||!env.RIDES)return reply(503)
  try {
    // Binding key is transient to the limiter, never persisted in a report or logged.
    if(!(await env.NATIVE_RIDE_LIMIT.limit({key:ip})).success)return reply(429)
  }catch{return reply(503)}
  let raw,data,kind
  try{raw=await bounded(request.body,len);data=JSON.parse(raw);kind=nativeKind(data)}
  catch(e){return reply(e===413?413:400)}
  if(!kind)return reply(400)
  try{
    const db=env.RIDES
    const [,,q]=await db.batch([
      // Durable global guard in the same transaction. Prevent one hot client from churning storage.
      db.prepare('INSERT INTO native_rides(receipt,kind,build,payload) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM native_rides WHERE received>unixepoch()-60)<5 ON CONFLICT(receipt) DO NOTHING')
        .bind(id,kind,kind==='city'?data.diagnostics.build:data.build,raw),
      db.prepare('DELETE FROM native_rides WHERE seq IN (SELECT seq FROM native_rides ORDER BY seq DESC LIMIT -1 OFFSET 5)'),
      db.prepare('SELECT seq,(payload=?) AS same FROM native_rides WHERE receipt=?').bind(raw,id)
    ])
    const row=q.results?.[0]
    if(!row)return reply(429)
    if(row.same!==1)return reply(409)
    if(!Number.isSafeInteger(row.seq)||row.seq<1)return reply(503)
    return reply(200,{stored:true,receipt:id,serial:row.seq})
  }catch{return reply(503)}
}
