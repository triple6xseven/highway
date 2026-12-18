import test from 'node:test'
import assert from 'node:assert/strict'
import {localBook} from '../src/city/records.js'
import {visitKey} from '../src/link/visits.js'
import {applyVisit,expire} from '../bridge/visits.js'
import {boardKey,records,recordsRoute} from '../bridge/leaderboard.js'

test('Recent Global visits are sealed per scope, replaceable, forgettable and bounded',async()=>{
  const keys=await visitKey({tag:'home'},'device'),other=await visitKey({tag:'other'},'device')
  const box=await keys.seal('  Kai  ')
  const entry=[keys.id,box,1000]
  assert.deepEqual(await keys.open(entry),{name:'Kai',when:1000,self:true})
  assert.equal(await other.open(entry),undefined)
  assert.equal(await keys.open([other.id,box,1000]),undefined)
  let rows=[]
  for(let i=0;i<60;i++)rows=applyVisit(rows,i,'name',1000+i)
  assert.equal(rows.length,24)
  rows=applyVisit(rows,43,'new',2000)
  assert.deepEqual(rows[0],[43,'new',2000])
  assert.equal(applyVisit(rows,43,'',2000).length,23)
  assert.equal(expire(rows,2000+7*86400000).length,0)
})

test('Local records remember the model used and preserve older results without a model',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const book=localBook(storage)
  book.put('jump','Leo',203,true,'Tsubaki')
  book.put('jump','Lumi',180,false)
  assert.deepEqual(localBook(storage).rank('jump'),[{name:'Leo',value:203,car:'Tsubaki'},{name:'Lumi',value:180}])
})

test('Global boards partition weather, physics and UTC day',()=>{
  const base='https://test.invalid/records-v1/'
  const day=Math.floor(Date.now()/86400000)
  assert.equal(boardKey(new URL(base+'daily/clear/standard/'+day)).kind,'daily')
  assert.equal(boardKey(new URL(base+'radar/clear/standard/orbital')).kind,'radar')
  assert.equal(boardKey(new URL(base+'drift/clear/standard/orbital')),null)
  assert.equal(boardKey(new URL(base+'daily/clear/standard/'+(day-7))),null)
  assert.notEqual(boardKey(new URL(base+'drift/clear/adrenaline')).key,boardKey(new URL(base+'drift/clear/standard')).key)
  assert.equal(recordsRoute(new Request(base+'drift/clear/standard',{method:'POST'}),null,new URL(base+'drift/clear/standard')).status,403)
})

test('Global ranking retains the best valid score per normalized nickname',async()=>{
  let saved
  const store={async get(){return saved},async put(_,rows){saved=rows},async transaction(write){return write(this)}}
  const submit=(name,value,handling,car)=>records(store,new Request('https://test.invalid/records-v1/slalom/clear/standard',{method:'POST',body:JSON.stringify({name,value,handling,car})}),'slalom')
  await submit('Nori',5000)
  await submit('NORI',7000)
  await submit('Nori',5000,'sport','invalid car')
  await submit('Mika',4400,'pro','Kaido')
  await submit('Mika',4400,'pro','Dune')
  await submit('Mika',4500,'pro','Veloce')
  assert.equal((await submit('Mika',20)).status,400)
  const response=await records(store,new Request('https://test.invalid'),'slalom')
  assert.deepEqual((await response.json()).rows,[{name:'Mika',value:4400,handling:'pro',car:'Kaido'},{name:'Nori',value:5000,handling:'sport'}])
})
