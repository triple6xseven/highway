// Offline only: actual WHATWG requests + real SQLite schema/queries in an atomic in-memory D1 adapter.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nativeRide} from '../receiver/worker.mjs'
const endpoint='https://highway-rides.triple6xseven.workers.dev/v1/native-ride'
const rev='f'.repeat(40)
const tidal={schema:'highway-tidal-live-v1',build:'58',sourceRevision:rev,committedTick:32,counts:{callback:12},physicsRefusals:[]}
const city={mode:'cityExpanded',ticks:246,diagnostics:{schema:'highway-native-city-preview-diagnostics-v1',sourceRevision:rev,build:'58'}}
function fixture(){
 const sql=new DatabaseSync(':memory:')
 sql.exec(readFileSync(new URL('../receiver/schema.sql',import.meta.url),'utf8'))
 const db={prepare:(s)=>({s,bind:(...args)=>({s,args})}),batch(stmts){sql.exec('BEGIN');try{
   const r=stmts.map(({s,args=[]})=>({results:sql.prepare(s).all(...args)}))
   sql.exec('COMMIT');return r
 }catch(e){sql.exec('ROLLBACK');throw e}}}
 return {sql,env:{RIDES:db,NATIVE_RIDE_ENABLED:'1',NATIVE_RIDE_LIMIT:{limit:async()=>({success:true})}}}
}
function req(data=tidal,opts={}){
 const raw=typeof data==='string'?data:JSON.stringify(data)
 const h={'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(raw)),'X-Ride-Receipt':randomUUID(),'CF-Connecting-IP':'192.0.2.1',...opts.headers}
 return new Request(opts.url||endpoint,{method:opts.method||'POST',headers:h,body:opts.method==='GET'?undefined:raw})
}
test('store real native envelopes verbatim, confirm receipt, retry exact bytes; conflict never confirms',async()=>{
 const {env,sql}=fixture(),id=randomUUID(),opts={headers:{'X-Ride-Receipt':id}}
 const raw=JSON.stringify(tidal,null,2)
 const r=await nativeRide(req(raw,opts),env);assert.equal(r.status,200);assert.deepEqual(await r.json(),{stored:true,receipt:id,serial:1})
 assert.equal((await nativeRide(req(raw,opts),env)).status,200)
 assert.equal(sql.prepare('SELECT payload FROM native_rides').get().payload,raw)
 assert.equal((await nativeRide(req(city,opts),env)).status,409)
 assert.equal((await nativeRide(req(city),env)).status,200)
 assert.equal(sql.prepare('SELECT COUNT(*) as n FROM native_rides').get().n,2)
})
test('wrong path, verb, origin, receipt, schema, size, malformed, missing bindings and faults reject',async()=>{
 const {env,sql}=fixture()
 for(const [request,status] of [
   [req(tidal,{url:endpoint.replace('native-ride','ride')}),404],[req(tidal,{method:'GET'}),405],
   [req(tidal,{headers:{Origin:'capacitor://localhost'}}),403],[req(tidal,{headers:{Authorization:'Bearer nope'}}),403],
   [req(tidal,{headers:{'X-Ride-Receipt':'invalid'}}),400],[req(tidal,{headers:{'Content-Type':'application/x-ndjson'}}),415],
   [req(tidal,{headers:{'Content-Encoding':'gzip'}}),415],[req(tidal,{headers:{'Content-Length':'0'}}),411],
   [req(tidal,{headers:{'Content-Length':'65537'}}),413],[req(tidal,{headers:{'Content-Length':'6'}}),413],
   [req('abc'),400],[req({...tidal,notes:'not developer instrumentation'}),400],[req({schema:'fake'}),400],
   [req({...tidal,physicsRefusals:Array(13).fill({})}),400],[req({...city,diagnostics:{...city.diagnostics,sourceRevision:'unknown'}}),400]
 ])assert.equal((await nativeRide(request,env)).status,status)
 for(const [key,value,status] of [['NATIVE_RIDE_ENABLED','0',404],['NATIVE_RIDE_LIMIT',undefined,503],['RIDES',{},503],['NATIVE_RIDE_LIMIT',{limit:async()=>({success:false})},429]]){
   assert.equal((await nativeRide(req(),{...env,[key]:value})).status,status)
 }
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,0)
})
test('durable cap, retention and pending retry after ACK loss at capacity',async()=>{
 const {env,sql}=fixture(),ids=[]
 for(let i=0;i<5;i++){ids.push(randomUUID());assert.equal((await nativeRide(req(tidal,{headers:{'X-Ride-Receipt':ids.at(-1)}}),env)).status,200)}
 assert.equal((await nativeRide(req(),env)).status,429)
 assert.equal((await nativeRide(req(tidal,{headers:{'X-Ride-Receipt':ids[0]}}),env)).status,200)
 sql.exec('UPDATE native_rides SET received=received-61')
 assert.equal((await nativeRide(req(),env)).status,200)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,5)
 assert.equal(sql.prepare('SELECT 1 FROM native_rides WHERE receipt=?').get(ids[0]),undefined)
})
