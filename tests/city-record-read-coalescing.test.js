import test from 'node:test'
import assert from 'node:assert/strict'
import {cityRecordView} from '../src/city/record-view.js'

function deferred(){
  let resolve,reject
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no})
  return {promise,resolve,reject}
}

test('switching Global/Class during a City board GET shares one request and draws only the last filter',async()=>{
  const ride={},view=cityRecordView(()=>ride,()=>true),reply=deferred()
  let calls=0
  const draws=[]
  const request=i=>view.select('radar').read(()=>{calls++;return reply.promise},
    table=>draws.push(i%2?table.rows:table.overall),assert.fail)
  const requests=Array.from({length:10},(_,i)=>request(i))
  assert.equal(calls,1)
  reply.resolve({rows:'class',overall:'all'})
  await Promise.all(requests)
  assert.deepEqual(draws,['class'])
  await view.select('radar').read(()=>assert.fail('cache not retained'),table=>draws.push(table.overall),assert.fail)
  assert.deepEqual(draws,['class','all'])
})

test('in-flight City reads respect writes, closing, ride changes and retry after a shared failure',async()=>{
  let ride={},calls=0
  const view=cityRecordView(()=>ride,()=>true),draws=[],failures=[]
  const start=(key,reply)=>view.select(key).read(()=>{calls++;return reply.promise},
    data=>draws.push(data),()=>failures.push(key))
  const old=deferred(),fresh=deferred(),reopened=deferred(),newRide=deferred(),retry=deferred()
  const a=start('jump',old)
  view.forget() // a score changed before the old body arrived
  const b=start('jump',fresh)
  old.resolve('old standings')
  await a
  const c=start('jump',fresh)
  view.invalidate()
  const d=start('jump',reopened)
  ride={}
  const e=start('jump',newRide),f=start('jump',newRide)
  assert.equal(calls,4)
  fresh.resolve('before close')
  reopened.resolve('previous ride')
  newRide.reject(new Error('offline'))
  await Promise.all([b,c,d,e,f])
  assert.deepEqual(draws,[])
  assert.deepEqual(failures,['jump'])
  const g=start('jump',retry)
  retry.resolve('retry')
  await g
  assert.deepEqual(draws,['retry'])
  assert.equal(calls,5)
})
