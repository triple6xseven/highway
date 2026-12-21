import test from 'node:test'
import assert from 'node:assert/strict'
import {downloadLeader} from '../src/leader-network.js'
import {ghostHeader,poseSize,stampTape} from '../src/world-ghost.js'
import {carAt} from '../src/city/record-identity.js'

const film='00000000-0000-0000-0000-000000000001'
const leader={name:'Lumi',value:1000,car:carAt(0),handling:'sport',weather:'clear'}
const bytes=stampTape(new Uint8Array(ghostHeader+11*poseSize),
  {kind:'jump',index:null,variant:0,duration:1000,points:1000,step:100,weather:'clear',handling:'sport'})
const url='jump/clear/standard'

test('plays a recording streamed without Content-Length, including split headers',async t=>{
  const response=new Response(new ReadableStream({start(stream){
    stream.enqueue(bytes.subarray(0,7))
    stream.enqueue(bytes.subarray(7,33))
    stream.enqueue(bytes.subarray(33))
    stream.close()
  }}))
  t.mock.method(globalThis,'fetch',async()=>response)
  const recording=await downloadLeader(url,'value',film,leader)
  assert.equal(recording.id,film)
  assert.equal(recording.duration,1000)
  assert.equal(recording.sample(500,{}).a,0)
  assert.equal(response.body.locked,false)
})

test('a disconnected replay download releases its stream lock',async t=>{
  const disconnected=new Error('Disconnected')
  const response=new Response(new ReadableStream({pull(stream){stream.error(disconnected)}}))
  t.mock.method(globalThis,'fetch',async()=>response)
  await assert.rejects(downloadLeader(url,'value',film,leader),disconnected)
  assert.equal(response.body.locked,false)
})
