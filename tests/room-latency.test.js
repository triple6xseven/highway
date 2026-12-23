import test from 'node:test'
import assert from 'node:assert/strict'
import {readRoomLatency,peerPingFreshMs,posePeerRtt} from '../src/room-latency.js'

test('solo server latency becomes unknown peer latency on join, never an inherited 30 ms',()=>{
  const link={multi:true,seats:[],hasHub:true,hubPing:30,primary:1},samples=new Map()
  assert.deepEqual(readRoomLatency(link,null,true,true,samples,1000),{target:'hub',ms:30})
  assert.deepEqual(readRoomLatency(link,null,false,true,samples,1000),{target:'',ms:null})
  link.seats=[1]
  assert.deepEqual(readRoomLatency(link,{},true,true,samples,1050),{target:'peer',ms:null})
  samples.set(1,{ms:83.7,at:1100})
  assert.deepEqual(readRoomLatency(link,{},true,true,samples,1100),{target:'peer',ms:84})
  assert.deepEqual(readRoomLatency(link,{},true,true,samples,1100+peerPingFreshMs),{target:'peer',ms:null})
  assert.deepEqual(readRoomLatency(link,null,true,true,samples,1100+peerPingFreshMs),{target:'hub',ms:30})
  link.hasHub=false
  assert.deepEqual(readRoomLatency(link,null,true,true,samples,2000),{target:'',ms:null})
})
test('host and direct peer RTT remain separate; max uses only fresh admitted seats',()=>{
  const link={multi:true,primary:2,seats:[1,2],hubPing:30,hasHub:true}
  const samples=new Map([[0,{ms:35.6,at:10000}],[1,{ms:210,at:1000}],[2,{ms:72,at:10000}],[3,{ms:800,at:10000}]])
  assert.deepEqual(readRoomLatency(link,{},true,false,samples,10500),{target:'host',ms:36})
  assert.deepEqual(readRoomLatency(link,{},true,true,samples,10500),{target:'max',ms:72,sampled:1,total:2})
  samples.set(1,{ms:96,at:10600})
  assert.deepEqual(readRoomLatency(link,{},true,true,samples,10600),{target:'max',ms:96,sampled:2,total:2})
  link.seats=[2]
  assert.deepEqual(readRoomLatency(link,{},true,true,samples,10700),{target:'peer',ms:72})
  const direct=new Map([[1,{ms:0.2,at:10000}]])
  assert.deepEqual(readRoomLatency({}, {},false,true,direct,10100),{target:'peer',ms:1})
  assert.deepEqual(readRoomLatency(null,null,false,false,direct,10100),{target:'',ms:null})
})

test('City prediction uses only a fresh sample for the actual seat or forwarding hop',()=>{
  const at=1000,now=at+peerPingFreshMs
  const samples=new Map([[0,{ms:33.5,at:now}],[1,{ms:170,at}],[2,{ms:72.4,at:now}]])
  assert.equal(posePeerRtt(samples,1,true,now),0)
  assert.equal(posePeerRtt(samples,2,true,now),72.4)
  assert.equal(posePeerRtt(samples,3,true,now),0)
  assert.equal(posePeerRtt(samples,3,false,now),33.5)
  assert.equal(posePeerRtt(samples,3,false,now+peerPingFreshMs),0)
})
