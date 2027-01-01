import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nativeRide,nativeKind,validSingleFlightShadow,maxBytes} from '../receiver/worker.mjs'
const endpoint='https://highway-rides.triple6xseven.workers.dev/v1/native-ride'
const rev='f'.repeat(40)
const key='singleFlightShadowLastRun'
const samples=JSON.parse(readFileSync(new URL('./shadow-receipts.generated.json',import.meta.url),'utf8'))
const city={mode:'cityExpanded',ticks:246,diagnostics:{schema:'highway-native-city-preview-diagnostics-v1',sourceRevision:rev,build:'60'}}
const tidal={schema:'highway-tidal-live-v1',build:'58',sourceRevision:rev,committedTick:32,counts:{callback:12},physicsRefusals:[]}
function fixture(){
 const sql=new DatabaseSync(':memory:')
 sql.exec(readFileSync(new URL('../receiver/schema.sql',import.meta.url),'utf8'))
 sql.exec("CREATE TABLE rides(seq INTEGER PRIMARY KEY, payload TEXT); INSERT INTO rides VALUES(1,'old web row')")
 const db={prepare:(s)=>({s,bind:(...args)=>({s,args})}),batch(stmts){sql.exec('BEGIN');try{
   const r=stmts.map(({s,args=[]})=>({results:sql.prepare(s).all(...args)}))
   sql.exec('COMMIT');return r
 }catch(e){sql.exec('ROLLBACK');throw e}}}
 return {sql,env:{RIDES:db,NATIVE_RIDE_ENABLED:'1',NATIVE_RIDE_LIMIT:{limit:async()=>({success:true})}}}
}
function req(data,{receipt=randomUUID(),headers={},url=endpoint,method='POST'}={}){
 const raw=typeof data==='string'?data:JSON.stringify(data)
 const h={'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(raw)),'X-Ride-Receipt':receipt,'CF-Connecting-IP':'192.0.2.1',...headers}
 return new Request(url,{method,headers:h,body:method==='GET'?undefined:raw})
}
function envelope(s){return {...city,[key]:s}}
test('actual Swift JSONEncoder receipts: empty, pending, warmed/60 samples and reserve max',async()=>{
 const {env,sql}=fixture()
 let previous=0
 for(const [name,s] of Object.entries(samples)){
   assert.equal(validSingleFlightShadow(s),true,name)
   const raw=JSON.stringify(envelope(s),null,2),receipt=randomUUID()
   const r=await nativeRide(req(raw,{receipt}),env)
   assert.equal(r.status,200,name)
   const ack=await r.json(),{seq:serial,payload}=sql.prepare('SELECT seq,payload FROM native_rides WHERE receipt=?').get(receipt)
   assert.equal(Number.isSafeInteger(serial)&&serial>previous,true);previous=serial
   assert.deepEqual(ack,{stored:true,receipt,serial});assert.equal(payload,raw)
   const retry=await nativeRide(req(raw,{receipt}),env)
   assert.equal(retry.status,200);assert.deepEqual(await retry.json(),ack)
   // Same receipt, different *otherwise valid* report preserves conflict semantics.
   assert.equal((await nativeRide(req({...envelope(s),ticks:247},{receipt}),env)).status,409)
 }
 assert.equal(samples.empty.actualFullRenderCPU.count,0)
 assert.equal(samples.pending.slotPending,true)
 assert.equal(samples.warmed.actualFullRenderCPU.count,60)
 assert.equal(samples.maxDuration.actualFullRenderCPU.maxMs,10000)
 for(const name of ['candidateFullReserveMs','candidateSourceReserveMs','candidatePostSourceReserveMs'])assert.equal(samples.maxDuration[name],10001)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,4)
 assert.equal(sql.prepare('SELECT payload FROM rides WHERE seq=1').get().payload,'old web row')
})
test('unrecorded City/Tidal backward compatibility; no shadow on Tidal and old route unchanged',async()=>{
 const {env,sql}=fixture()
 let n=0
 for(const data of [city,tidal,{...city,diagnostics:{...city.diagnostics,legacyTiming:{arbitraryOld:1}}}]){
   assert.equal(nativeKind(data),data===tidal?'tidal':'city')
   const receipt=randomUUID(),raw=JSON.stringify(data)
   const r=await nativeRide(req(raw,{receipt}),env);assert.equal(r.status,200)
   assert.deepEqual(await r.json(),{stored:true,serial:++n,receipt})
   assert.equal(sql.prepare('SELECT payload FROM native_rides WHERE receipt=?').get(receipt).payload,raw)
 }
 assert.equal((await nativeRide(req({...tidal,[key]:samples.empty}),env)).status,400)
 assert.equal((await nativeRide(req(city,{url:endpoint.replace('native-ride','ride')}),env)).status,404)
 assert.equal((await nativeRide(req(envelope(samples.empty),{method:'GET'}),env)).status,405)
 assert.equal((await nativeRide(req(envelope(samples.empty),{headers:{Origin:'https://triple6xseven.github.io'}}),env)).status,403)
 // Backward compatibility: old City shape's duplicate keys were historically accepted.
 const legacyRaw=JSON.stringify(city).replace('"ticks":246','"ticks":245,"ticks":246')
 assert.equal((await nativeRide(req(legacyRaw),env)).status,200)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,4)
})
test('exact closed shape, types, cap, typed bounds, no identity/source/raw data in shadow',async()=>{
 const {env,sql}=fixture()
 assert.equal((await nativeRide(req(city),env)).status,200)
 const e=samples.empty,w=samples.warmed,bad=[]
 for(const value of [null,[],{},42,'text'])bad.push([value,'not report'])
 for(const [name,value] of [
   ['schema','city-single-flight-shadow-v2'],['callbacksWhileBusy',2_000_001],['superseded',-1],['warmup',1.25],
   ['matchedTerminal','1'],['failedTerminal',true],['rateRefused',null],['noHeadroom',Number.MAX_SAFE_INTEGER+1],
   ['saturated',0],['slotPending','false'],['validAccounting',null],['timestamp',123],['command','token'],
   ['absoluteTime',2],['playerID','private'],['fps',60],['unknown',{}],['__proto__',null],
 ])bad.push([{...e,[name]:value},name])
 for(const name of Object.keys(e)){
   const v={...e};delete v[name];bad.push([v,'missing '+name])
 }
 for(const v of [null,[],{count:0,p95Ms:0},{count:0,run:'id'},{count:61},{count:-1},{count:1.5},
   {count:'0'},{count:1},{count:1,p95Ms:1,p99Ms:2,maxMs:3,identity:'secret'},
   {count:1,p95Ms:null,p99Ms:2,maxMs:3},{count:1,p95Ms:4,p99Ms:2,maxMs:3},
   {count:1,p95Ms:1,p99Ms:2,maxMs:10000.001},{count:1,p95Ms:-1,p99Ms:2,maxMs:3},
   {count:1,p95Ms:'1',p99Ms:2,maxMs:3},{count:1,p95Ms:[1],p99Ms:2,maxMs:3}
 ])bad.push([{...e,actualObserveOnlyCPU:v},'bad timing summary'])
 bad.push([{...e,candidateFullReserveMs:10},'unwarmed reserve'])
 bad.push([{...w,candidateFullReserveMs:9.999},'reserve min'])
 bad.push([{...w,candidateSourceReserveMs:10001.001},'reserve max'])
 bad.push([{...w,candidatePostSourceReserveMs:null},'null optional'])
 const missingReserve={...w};delete missingReserve.candidateFullReserveMs;bad.push([missingReserve,'missing warmed reserve'])
 bad.push([{...e,actualSourcePreparationCPU:{count:1,p95Ms:0,p99Ms:0,maxMs:0}},'source count mismatch'])
 bad.push([{...e,validAccounting:false},'accounting field mismatch'])
 for(const [s,label] of bad){
   assert.equal(validSingleFlightShadow(s),false,label)
   assert.equal((await nativeRide(req(envelope(s)),env)).status,400,label)
 }
 // A truthful failure of the accounting invariant is useful diagnosis, not grounds for losing the log.
 assert.equal(validSingleFlightShadow({...e,callbacksWhileBusy:1,validAccounting:false}),true)
 assert.equal(validSingleFlightShadow({...e,callbacksWhileBusy:2_000_000,untrackedBusy:2_000_000,saturated:true}),true)
 // JSON.parse allows the overflow numeric literal; it must not pass the bounds check.
 assert.equal((await nativeRide(req(JSON.stringify(envelope(w)).replace(/"maxMs":\d+(?:\.\d+)?/,'"maxMs":1e309')),env)).status,400)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,1)
 assert.equal(sql.prepare('SELECT payload FROM rides WHERE seq=1').get().payload,'old web row')
})
test('raw duplicate-key injection refused only for optional shadow; escaped aliases also rejected',async()=>{
 const {env,sql}=fixture()
 const raw=JSON.stringify(envelope(samples.empty))
 for(const v of [
   raw.replace('"callbacksWhileBusy":0','"callbacksWhileBusy":{"coordinates":[1,2]},"callbacksWhileBusy":0'),
   raw.replace('"schema":"city-single-flight-shadow-v1"','"schema":"private string","\\u0073chema":"city-single-flight-shadow-v1"'),
   raw.replace('"actualFullRenderCPU":{"count":0}','"actualFullRenderCPU":{"count":{"id":"secret"},"count":0}'),
   raw.replace('"singleFlightShadowLastRun":','"singleFlightShadowLastRun":{"nonce":"private"},"singleFlightShadowLastRun":'),
 ])assert.equal((await nativeRide(req(v),env)).status,400)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,0)
 // Delimiters in legitimate legacy diagnostic strings and same key in distinct scopes are not duplicates.
 const data={...envelope(samples.empty),diagnostics:{...city.diagnostics,phase:'{[}] \\"a\\":1',repeatedNames:[{count:0},{count:1}]}}
 assert.equal((await nativeRide(req(data),env)).status,200)
})
test('shadow obeys real body and global limits; wrong bytes, UTF8, path, disabled binding do not store',async()=>{
 const {env,sql}=fixture(),raw=JSON.stringify(envelope(samples.warmed))
 assert.equal(maxBytes,65536)
 for(const n of [65537,120000]){
   const text=raw+' '.repeat(n-Buffer.byteLength(raw))
   assert.equal(Buffer.byteLength(text),n)
   assert.equal((await nativeRide(req(text),env)).status,413)
 }
 assert.equal((await nativeRide(req(raw,{headers:{'Content-Length':'2'}}),env)).status,413)
 assert.equal((await nativeRide(req(raw,{headers:{'Content-Length':String(raw.length+1)}}),env)).status,400)
 const bytes=Uint8Array.of(0xff,0xff)
 const invalid=new Request(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Content-Length':'2','X-Ride-Receipt':randomUUID(),'CF-Connecting-IP':'192.0.2.1'},body:bytes})
 assert.equal((await nativeRide(invalid,env)).status,400)
 assert.equal((await nativeRide(req(raw),{...env,NATIVE_RIDE_ENABLED:'0'})).status,404)
 assert.equal((await nativeRide(req(raw),{...env,NATIVE_RIDE_LIMIT:undefined})).status,503)
 assert.equal((await nativeRide(req(raw),{...env,NATIVE_RIDE_LIMIT:{limit:async()=>({success:false})}})).status,429)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,0)
 const receipts=[]
 for(let i=0;i<5;i++){
   const receipt=randomUUID();receipts.push(receipt)
   assert.equal((await nativeRide(req(raw,{receipt}),env)).status,200)
 }
 assert.equal((await nativeRide(req(raw),env)).status,429)
 assert.equal((await nativeRide(req(raw,{receipt:receipts[0]}),env)).status,200)
 sql.exec('UPDATE native_rides SET received=received-61')
 assert.equal((await nativeRide(req(raw),env)).status,200)
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM native_rides').get().n,5)
 assert.equal(sql.prepare('SELECT 1 FROM native_rides WHERE receipt=?').get(receipts[0]),undefined)
 assert.equal(sql.prepare('SELECT payload FROM rides WHERE seq=1').get().payload,'old web row')
})
