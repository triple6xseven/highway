// Offline differential check. Supply the exact pre-shadow receiver worker.mjs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {nativeKind as next,nativeRide as newRide} from '../receiver/worker.mjs'
const baseline=resolve(process.argv[2]||'missing-baseline.mjs')
assert.equal(createHash('sha256').update(readFileSync(baseline)).digest('hex'),'5af36757a49767920421e045bbd0fc228ccbc18ff6d3f43521a1c5ce0acbc99a')
const {nativeKind:prior,nativeRide:oldRide}=await import(pathToFileURL(baseline))
let n=0,statuses={}
for(let i=0;i<256;i++){
 let valid={mode:'cityExpanded',ticks:i,diagnostics:{schema:'highway-native-city-preview-diagnostics-v1',build:'58',sourceRevision:'f'.repeat(40),existingExtra:{ticks:i}}}
 let tide={schema:'highway-tidal-live-v1',build:'58',sourceRevision:'f'.repeat(40),committedTick:i,counts:{callback:i},physicsRefusals:Array(i%15).fill({})}
 for(let o of [valid,{...valid,ticks:-i},{...valid,mode:'city'}, {...valid,diagnostics:{...valid.diagnostics,sourceRevision:'unknown'}},tide,{...tide,committedTick:'0'}, {...tide,extra:i},null,[],{}]){
   assert.equal(prior(o),next(o));n++
 }
}
const reports=[{mode:'cityExpanded',ticks:3,diagnostics:{schema:'highway-native-city-preview-diagnostics-v1',build:'58',sourceRevision:'f'.repeat(40)}},{schema:'highway-tidal-live-v1',build:'58',sourceRevision:'f'.repeat(40),committedTick:14,counts:{callback:3},physicsRefusals:[]}]
let matched=0
for(const report of reports)for(const mode of ['valid','origin','inactive','missingRate','rateRejected','storeError','badType','noContentLength','tooBig','notPost','invalidBuild','keyExtra']){
 const obj=structuredClone(report)
 if(mode==='invalidBuild'){if(obj.diagnostics)obj.diagnostics.build='unknown';else obj.build='unknown'}
 if(mode==='keyExtra')obj.extra=1
 const body=JSON.stringify(obj)
 const headers={'Content-Type':mode==='badType'?'text/plain':'application/json','Content-Length':mode==='noContentLength'?'0':mode==='tooBig'?'65537':String(Buffer.byteLength(body)),'X-Ride-Receipt':'00000000-0000-4000-8000-000000000000','CF-Connecting-IP':'192.0.2.1',...(mode==='origin'?{Origin:'http://example.test'}:{})}
 async function run(fn){
  let stmts=[],rates=[]
  const env={NATIVE_RIDE_ENABLED:mode==='inactive'?'0':'1',NATIVE_RIDE_LIMIT:mode==='missingRate'?null:{async limit(r){rates.push(r);return{success:mode!=='rateRejected'}}},RIDES:{prepare(s){return{s,bind(...a){return{s,a}}}},batch(s){stmts=s.map(({s,a=[]})=>({s,a}));if(mode==='storeError')throw Error('test');return[{}, {},{results:[{seq:17,same:1}]}]}}}
  const r=await fn(new Request('https://highway-rides.triple6xseven.workers.dev/v1/native-ride',{method:mode==='notPost'?'GET':'POST',headers,body:mode==='notPost'?undefined:body}),env)
  return [r.status,Object.fromEntries(r.headers),await r.text(),stmts,rates]
 }
 let old=await run(oldRide),now=await run(newRide);assert.deepEqual(old,now);matched++;statuses[now[0]]=(statuses[now[0]]??0)+1
}
console.log('NATIVE_RECEIVER_LEGACY_PARITY_PASS classifier='+n+' endpoint='+matched+' statuses='+JSON.stringify(statuses))
