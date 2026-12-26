import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compileReflexOfficialResults} from '../scripts/reflex-official-results.mjs'
import {officialReflexResult} from '../src/reflex-official-results.js'
import {mountainRoutes,passCourseLayout} from '../src/mountain-contract.js'
import {unpackLines,unpackExtraLines} from '../src/pass-ghosts.js'
import {passTable} from '../src/pass-standings.js'

const load=file=>readFileSync(new URL('../public/'+file,import.meta.url))
const official=(table,index,metric,car)=>officialReflexResult(table,'clear','standard',index,metric,car)
test('ReflexCore manifest is exactly and reproducibly compiled from the original four packs',()=>{
  const text=compileReflexOfficialResults()
  assert.equal(compileReflexOfficialResults(),text)
  assert.equal(readFileSync(new URL('../src/reflex-official-results-data.js',import.meta.url),'utf8'),text)
  assert.throws(()=>compileReflexOfficialResults(file=>{
    const bytes=load(file)
    if(file==='solo-paces.hwg')bytes.writeUInt32BE(0,4)
    return bytes
  }),/slot 0/)
})

test('104 genuine authored runs map to their fastest and highest-drift exact physical clips',()=>{
  const buffers=new Map()
  let count=0
  for(const city of [false,true])for(const route of mountainRoutes)for(const direction of [1,-1]){
    const table=passTable(direction,city),index=route.index
    if(city&&route.pose===null){assert.equal(official(table,index,'time'),null);continue}
    const file=city?(route.shared?'paces.hwg':'city-extra-paces.hwg'):(route.shared?'solo-paces.hwg':'solo-extra-paces.hwg')
    if(!buffers.has(file))buffers.set(file,Uint8Array.from(load(file)).buffer)
    const clips=(route.shared?unpackLines:unpackExtraLines)(buffers.get(file),index,direction,city)
    if(index>=15||city&&index>=11){
      assert.equal(clips,null)
      for(const metric of ['time','drift'])assert.equal(official(table,index,metric),null)
      continue
    }
    const records=[clips.time.leader,clips.drift.leader]
    count+=records.length
    for(const metric of ['time','drift'])for(const car of [null,...new Set(records.map(r=>r.car))]){
      const matches=records.filter(r=>(car===null||car===r.car)&&r[metric]>0)
      const row=official(table,index,metric,car)
      if(!matches.length){assert.equal(row,null);continue}
      const scores=matches.map(r=>r[metric])
      assert.equal(row[metric],(metric==='time'?Math.min:Math.max)(...scores))
      assert.ok(row.official)
      assert.ok(Object.isFrozen(row))
      assert.equal(row.name,'ReflexCore')
      assert.equal(row.table,table)
      assert.equal(row.course,route.name)
      assert.equal(row.index,index)
      assert.equal(row.direction,direction)
      assert.equal(row.city,city)
      assert.equal(row.metric,metric)
      assert.equal(row.layout,passCourseLayout(table,index))
      const tape=clips[row.tapeMetric]
      assert.deepEqual(tape.leader,{name:row.name,car:row.car,handling:row.handling,weather:row.weather,time:row.time,drift:row.drift})
    }
  }
  assert.equal(count,104)
})

test('classes cannot borrow records and genuine cross-metric and car results stay separate',()=>{
  for(const [weather,division] of [['rain','standard'],['mist','standard'],['clear','adrenaline'],['clear','all']])
    assert.equal(officialReflexResult('descent2',weather,division,0),null)
  for(const kind of ['descent1','ridgeUp','daily','constructor','__proto__'])assert.equal(official(kind,0,'time'),null)
  assert.equal(official('ridgeDown2',11,'drift'),null)
  assert.equal(official('descent2','8','time'),null)
  assert.equal(official('descent2',8,'time','Vesper'),null)
  assert.equal(official('descent2',8,'drift','Orbit'),null)
  assert.equal(official('descent2',8,'time').car,'Orbit')
  assert.equal(official('descent2',8,'drift').car,'Kaido')
  assert.equal(official('descent2',8,'time','Kaido').tapeMetric,'drift')
  for(const [index,points] of [[2,2880],[5,259],[10,1164]]){
    const row=official('ridgeDown2',index,'drift')
    assert.equal(row.drift,points)
    assert.equal(row.tapeMetric,'time')
  }
})
