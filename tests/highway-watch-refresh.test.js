import test from 'node:test'
import assert from 'node:assert/strict'
import {downloadLeader,RetiredRecording,watchLeaderWithRefresh} from '../src/leader-network.js'
import {cityRecordView} from '../src/city/record-view.js'

const film='00000000-0000-0000-0000-000000000001'
const old={id:'old'},next={id:'new'}

test('only normal retired-tape HTTP statuses are classed as a stale recording',async t=>{
  let status
  t.mock.method(globalThis,'fetch',async()=>new Response('unavailable',{status}))
  for(status of [404,410]){
    await assert.rejects(downloadLeader('jump/clear/standard','value',film,{}),
      error=>error instanceof RetiredRecording&&error.status===status)
  }
  status=503
  await assert.rejects(downloadLeader('jump/clear/standard','value',film,{}),
    error=>!(error instanceof RetiredRecording))
})

test('refreshes standings and downloads at most one actual replacement, never the removed ID again',async()=>{
  for(const status of [404,410]){
    const calls=[]
    const options={
      current:()=>true,
      async download(entry){calls.push(entry.id);if(entry===old)throw new RetiredRecording(status);return entry},
      async refresh(){calls.push('standings');return next}
    }
    assert.equal(await watchLeaderWithRefresh(old,options),next)
    assert.deepEqual(calls,['old','standings','new'])
    calls.length=0
    await assert.rejects(watchLeaderWithRefresh(old,{...options,async refresh(){
      calls.push('standings');return {id:'old'}
    }}),RetiredRecording)
    assert.deepEqual(calls,['old','standings'])
    calls.length=0
    await assert.rejects(watchLeaderWithRefresh(old,{...options,async download(entry){
      calls.push(entry.id);throw new RetiredRecording(410)
    }}),RetiredRecording)
    assert.deepEqual(calls,['old','standings','new'])
    calls.length=0
    await assert.rejects(watchLeaderWithRefresh(old,{...options,async download(){throw Error('offline')}}),/offline/)
    assert.deepEqual(calls,[])
  }
})

test('the fresh title is cached only by the active City selection; closing mid-recovery never plays it',async()=>{
  const ride={},view=cityRecordView(()=>ride,()=>true),rows=[]
  const first=view.select('radar')
  await first.read(async()=>old,v=>rows.push(v.id),assert.fail)
  const callbacks={start(){},play:tape=>rows.push('play '+tape.id),failed:assert.fail,settled(){}}
  const run=(selection,refresh)=>selection.watch(current=>watchLeaderWithRefresh(old,{
    current,async download(entry){if(entry===old)throw new RetiredRecording(404);return entry},
    refresh:()=>selection.refresh(refresh,v=>rows.push(v.id))
  }),callbacks)
  await run(first,async()=>next)
  await view.select('radar').read(assert.fail,v=>rows.push('cached '+v.id),assert.fail)
  assert.deepEqual(rows,['old','new','play new','cached new'])

  const late=view.select('radar')
  let resolve
  const started=new Promise(resolveStarted=>{
    const blocking=new Promise(resolveLater=>{resolve=resolveLater})
    late.promise=run(late,()=>{resolveStarted();return blocking})
  })
  await started
  await view.select('jump').read(async()=>({id:'jump'}),v=>rows.push(v.id),assert.fail)
  resolve(next)
  await late.promise
  assert.deepEqual(rows,['old','new','play new','cached new','jump'])
})
