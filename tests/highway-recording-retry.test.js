import test from 'node:test'
import assert from 'node:assert/strict'
import {recording} from '../bridge/recording.js'
import {ghostHeader,poseSize,stampTape} from '../src/world-ghost.js'
import {carAt} from '../src/city/record-identity.js'

test('an interrupted leader upload releases its reader and the same finish can retry',async()=>{
  const grant='00000000-0000-0000-0000-000000000001'
  const leader={name:'Lumi',value:1000,car:carAt(0),handling:'sport',weather:'clear',division:'standard'}
  const stored=new Map([['filmIndex',{ids:{},offers:{value:{grant,until:Date.now()+90000}}}],['overall',[leader]]])
  const db={
    get:key=>structuredClone(stored.get(key)),
    put:(key,val)=>stored.set(key,structuredClone(val)),
    transaction:run=>run(db)
  }
  const tape=stampTape(new Uint8Array(ghostHeader+11*poseSize),
    {kind:'jump',index:null,variant:0,duration:1000,points:1000,step:100,weather:'clear',handling:'sport'})
  const url=new URL('https://test.invalid/records-v1/jump/clear/standard?ghost=put')
  const board={kind:'jump',weather:'clear',physics:'standard'}
  const upload=req=>recording(db,req,board,url.searchParams,{})
  const request=body=>new Request(url,{method:'POST',headers:{'X-Run':grant},body,duplex:'half'})
  let sent=false
  const interrupted=request(new ReadableStream({pull(controller){
    if(sent)controller.error(new Error('Connection closed'))
    else{sent=true;controller.enqueue(tape.subarray(0,20))}
  }}))
  const denied=await upload(interrupted)
  assert.equal(denied.status,400)
  assert.equal(interrupted.body.locked,false)
  assert.deepEqual(stored.get('overall'),[leader])
  assert.equal(stored.get('filmIndex').offers.value.grant,grant)
  assert.deepEqual(stored.get('filmIndex').ids,{})

  const retry=request(tape)
  const saved=await upload(retry)
  assert.equal(saved.status,200)
  assert.equal(retry.body.locked,false)
  const {ghosts}=await saved.json()
  assert.equal(ghosts.value,stored.get('filmIndex').ids.value)
  assert.deepEqual(new Uint8Array(stored.get('film:'+ghosts.value)),tape)
})
