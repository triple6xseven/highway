import test from 'node:test'
import assert from 'node:assert/strict'
import {cityRecordView} from '../src/city/record-view.js'

function deferred(){
  let resolve,reject
  const pending=new Promise((yes,no)=>{resolve=yes;reject=no})
  return {resolve,reject,load:()=>pending}
}

test('Leaving or replacing the City Records view drops pending rows and errors, even if reopened',async()=>{
  let open=true
  const ride={}
  const view=cityRecordView(()=>ride,()=>open)
  const rows=[],errors=[]
  const draw=row=>rows.push(row),failed=()=>errors.push('error')
  const old=deferred()
  const prior=view.select('radar').read(old.load,draw,failed)
  open=false
  view.invalidate()
  old.resolve('old closed map')
  await prior
  assert.deepEqual(rows,[])
  open=true
  const switched=deferred()
  const pending=view.select('radar').read(switched.load,draw,failed)
  await view.select('jump').read(async()=> 'jump rows',draw,failed)
  switched.reject(Error('old failed response'))
  await pending
  assert.deepEqual(rows,['jump rows'])
  assert.deepEqual(errors,[])
})

test('Only the current Watch request may play, fail, settle, or flush the current rows',async()=>{
  const ride={}
  const view=cityRecordView(()=>ride,()=>true)
  const events=[]
  const callbacks=label=>({
    start:()=>events.push(label+' loading'),
    play:tape=>events.push(tape),
    failed:()=>events.push(label+' retry'),
    settled:()=>events.push(label+' settled')
  })
  const a=deferred(),b=deferred()
  const old=view.select('radar').watch(a.load,callbacks('A'))
  const active=view.select('jump')
  await active.read(async()=>9,()=>{},assert.fail)
  const current=active.watch(b.load,callbacks('B'))
  await active.watch(async()=> 'duplicate',callbacks('duplicate'))
  a.reject(Error('Old failed ghost'))
  await old
  assert.deepEqual(events,['A loading','B loading'])
  b.resolve('current B tape')
  await current
  await view.select('jump').read(()=>assert.fail('stale ghost cleared the new cache'),data=>{
    assert.equal(data,9)
  },assert.fail)
  const staleSuccess=deferred()
  const closed=view.select('jump').watch(staleSuccess.load,callbacks('Closed'))
  view.invalidate()
  staleSuccess.resolve('must not play')
  await closed
  const retry=view.select('jump')
  await retry.watch(async()=>{throw Error('offline')},callbacks('Retry'))
  await retry.watch(async()=> 'current tape',callbacks('Retry'))
  assert.deepEqual(events,['A loading','B loading','current B tape','B settled','Closed loading',
    'Retry loading','Retry retry','Retry settled','Retry loading','current tape','Retry settled'])
})

test('Same-key cache is bounded by the originating ride and existing four-second TTL',async()=>{
  let ride={},now=0
  const view=cityRecordView(()=>ride,()=>true,()=>now)
  const rows=[],draw=row=>rows.push(row)
  let fetches=0
  const read=()=>view.select('radar').read(async()=>++fetches,draw,assert.fail)
  await read()
  now=3999
  await read()
  now=4000
  await read()
  const prior=deferred()
  const stale=view.select('jump').read(prior.load,draw,assert.fail)
  ride={}
  prior.resolve('stale ride')
  await stale
  await read()
  view.forget()
  await read()
  assert.deepEqual(rows,[1,1,2,3,4])
})
