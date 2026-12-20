import assert from 'node:assert/strict'
import test from 'node:test'
import {categories,emptyTable,forecasts,legacyPassMerger,readTable,recordFinish} from '../src/pass-standings.js'

const card=(name,time,drift,handling='sport',car='Kaido')=>({name,time,drift,car,handling})
const encoded=(time,drift=time)=>JSON.stringify({time,drift})
function merge(buckets,division='standard'){
  const add=legacyPassMerger()
  let rows=emptyTable()
  for(const bucket of buckets)rows=add(rows,bucket,division)
  return rows
}
function original(buckets,division='standard'){
  let rows=emptyTable()
  for(const bucket of buckets){
    const old=readTable(JSON.parse(bucket),division)
    for(const k of categories)for(const entry of old[k])rows=recordFinish(rows,entry,32)
  }
  return rows
}

test('migration preserves canonical identity, exact ties and separate fastest/drift cards',()=>{
  const buckets=[
    encoded([card(' Écho ',91000,14000),card('Анна',97000,13000),card('Others',96000,18000)]),
    encoded([card('E\u0301CHO',91000,14900,'pro'),card('аННА',93000,12000,'downhill'),
      card('анна',93000,11900,'sport'),card('ignored',99000,9000,'adrenaline')]),
    encoded([card('Ｅcho',94500,13000),card('Éch\u202eo',92000,14900,'downhill')])
  ]
  const rows=merge(buckets)
  assert.deepEqual(rows,original(buckets))
  assert.deepEqual(rows.time.map(({name,handling})=>[name,handling]),
    [['Écho','sport'],['аННА','downhill'],['Ｅcho','sport'],['Others','sport']])
  assert.deepEqual(rows.drift.map(({name,handling})=>[name,handling]),
    [['Others','sport'],['ÉCHO','pro'],['Анна','sport'],['Ｅcho','sport']])
})

test('migration preserves ordering and truncation with the maximum rows from all five buckets',()=>{
  const rowsBy=(count,bucket,key)=>Array.from({length:count},(_,index)=>{
    const named=key==='time'?index:index+24
    const name=String.fromCharCode(0x410+named%27)+'e\u0301 ⚡'+(named%71).toString(36)+'.'+(bucket%3)
    const time=74700+(index%13)*310+bucket*35
    const drift=9900+(index%18)*910+bucket*81
    return card(bucket%2?name.toLowerCase():name,time,drift,index%2?'pro':'sport')
  })
  const buckets=forecasts.map((_,bucket)=>encoded(rowsBy(50,bucket,'time'),rowsBy(50,bucket,'drift')))
  const next=merge(buckets)
  assert.deepEqual(next,original(buckets))
  assert.equal(next.time.length,32)
  assert.equal(next.drift.length,32)
  assert.deepEqual(merge(buckets,'adrenaline'),emptyTable())
})
