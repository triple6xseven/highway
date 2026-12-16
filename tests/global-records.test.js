import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,records,recordsRoute} from '../bridge/leaderboard.js'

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
  const submit=(name,value,handling)=>records(store,new Request('https://test.invalid/records-v1/slalom/clear/standard',{method:'POST',body:JSON.stringify({name,value,handling})}),'slalom')
  await submit('Nori',5000)
  await submit('NORI',7000)
  await submit('Mika',4400,'pro')
  assert.equal((await submit('Mika',20)).status,400)
  const response=await records(store,new Request('https://test.invalid'),'slalom')
  assert.deepEqual((await response.json()).rows,[{name:'Mika',value:4400,handling:'pro'},{name:'Nori',value:5000}])
})
