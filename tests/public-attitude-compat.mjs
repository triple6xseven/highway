// Re-run with an actual unmodified release checkout (7565fd6):
// node tests/public-attitude-compat.mjs /path/to/old-highway
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {records,boardKey} from '../bridge/leaderboard.js'
import {readTape} from '../src/world-ghost.js'
import {film,poses,row} from './support/public-rotation-fixture.mjs'

const baseline=process.argv[2]
assert(baseline,'give the path to the released pre-extension checkout')
const release=path=>import(pathToFileURL(resolve(baseline,path)))
const oldIO=await release('src/leader-recorder.js'),oldView=await release('src/world-ghost.js'),oldAPI=await release('bridge/leaderboard.js')
const duration=60000,driver=row(duration),plain=film(duration,()=>({})),stunt=film(duration,poses)
const first=film(duration,()=>({}),oldIO.PassRecorder),previousStunt=film(duration,poses,oldIO.PassRecorder)
assert.deepEqual(plain,first,'ordinary films must remain byte-identical across generations')
const arch=readTape(previousStunt.buffer,'descent2',3,driver)
assert(arch&&arch.sample(4000,{}).tumblePitch===undefined,'legacy films do not suddenly acquire spin')
const vintage=oldView.readTape(stunt.buffer,'descent2',3,driver),modern=readTape(stunt.buffer,'descent2',3,driver)
assert(vintage&&modern)
let maxOldJump=0,maxOldYaw=0,past
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
for(let t=0;t<=duration;t+=5){
  const before=vintage.sample(t,{}),after=modern.sample(t,{}),orig=arch.sample(t,{})
  for(const field of ['a','b','height','v','steer','brake','nitro','variant'])assert.equal(before[field],after[field],field)
  maxOldYaw=Math.max(maxOldYaw,Math.abs(wrap(before.yaw-orig.yaw))*180/Math.PI)
  // Stream crosses the inverted seam of each spin inside this window.
  if(t>1200&&t<4800&&past)maxOldJump=Math.max(maxOldJump,Math.abs(before.roll-past.roll),Math.abs(before.airPitch-past.airPitch))
  past=before
}
assert(maxOldYaw<.14&&maxOldJump<.04)
const link='https://test.invalid/records-v1/descent2/clear/standard/3?'
async function receipt(api,bytes){
  const data=new Map([['overall',{time:[],drift:[]}]])
  const db={get:k=>structuredClone(Array.isArray(k)?new Map(k.map(x=>[x,data.get(x)])):data.get(k)),
    put:(k,v)=>data.set(k,structuredClone(v)),delete:k=>data.delete(k),transaction:f=>f(db)}
  const call=(query,body,grant)=>api.records(db,new Request(link+query,body?{method:'POST',body,headers:grant?{'X-Run':grant}:{}}:{}),'descent2',api.boardKey(new URL(link)))
  const {grant}=await (await call('scope=all&capture=1',JSON.stringify(driver))).json()
  assert(grant)
  const put=await call('ghost=put',bytes,grant);assert.equal(put.status,200)
  const {ghosts}=await put.json();assert(ghosts.time)
  const got=await call('ghost=time&id='+ghosts.time);assert.equal(got.status,200)
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()),bytes)
}
for(const api of [oldAPI,{records,boardKey}])
  for(const bytes of [first,previousStunt,stunt])await receipt(api,bytes)
console.log(JSON.stringify({ordinaryBytes:first.byteLength,oldClientMaxYawErrorDeg:maxOldYaw,oldClientMax5msAttitudeStepRad:maxOldJump,oldAndNewWorkerReceipts:6}))
