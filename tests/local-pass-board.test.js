import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey} from '../bridge/leaderboard.js'
import {Drift} from '../src/drift.js'
import {PassRun} from '../src/pass-run.js'
import {passStorageKey,mountainRoute} from '../src/mountain-contract.js'
import {initialPassMetric,initialPassScope,passNickname,readLocalPassBoard} from '../src/local-pass-board.js'
import {emptyTable,passTable,recordFinish,validFinish} from '../src/pass-standings.js'
import {activatePass,passCommand,startPass,stepPass} from '../src/touge-run.js'
import {selectPass} from '../src/touge-track.js'
import {followRoad} from './pilot.js'

const division='standard'
const card=(name,time,drift=0)=>({name,time,drift,handling:'sport',car:'Kaido'})
const rows=run=>({time:[run],drift:run.drift?[run]:[]})
const slot=(i,t='descent2',w='all',previous=false)=>passStorageKey(t,w,division,i,previous)
function memory(){
  const data=new Map()
  return {data,getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)}
}

test('online Solo and LAN players see the local row; eligible Global drivers still see Global',()=>{
  assert.equal(initialPassScope({connected:true,global:false}), 'local')
  assert.equal(initialPassScope({connected:true,global:true,localOnly:true}), 'local')
  assert.equal(initialPassScope({connected:false,global:true}), 'local')
  assert.equal(initialPassScope({connected:true,global:true}), 'all')
  assert.equal(initialPassMetric('drift','local',rows(card('Driver',105000))), 'time')
  assert.equal(initialPassMetric('drift','local',rows(card('Driver',105000,751))), 'drift')
  assert.equal(initialPassMetric('drift','all',rows(card('Driver',105000))), 'drift')
})

test('repair a damaged local aggregate only from its own route, direction and physical layout',()=>{
  const storage=memory(),i=8
  storage.setItem(slot(i),'{damaged')
  storage.setItem(slot(i,'descent2','clear'),JSON.stringify(rows(card('Current',106500))))
  storage.setItem(slot(i,'descent2','rain'),'{damaged again')
  storage.setItem(slot(i,'descent2','mist'),JSON.stringify(rows(card('Mixed case',111000,1200))))
  storage.setItem(slot(i,'descent2','all',true),JSON.stringify(rows(card('Previous',90100,5000))))
  storage.setItem(slot(i,'ascent2'),JSON.stringify(rows(card('Climbing',120000))))
  storage.setItem(slot(i,'ridgeDown2'),JSON.stringify(rows(card('City',95000))))
  storage.setItem(slot(i+1),JSON.stringify(rows(card('Next route',112000))))
  const local=readLocalPassBoard('descent2',division,i,false,storage)
  assert.deepEqual(local.time.map(r=>r.name),['Current','Mixed case'])
  assert.deepEqual(local.drift.map(r=>r.name),['Mixed case'])
  assert.deepEqual(JSON.parse(storage.getItem(slot(i))),local)
  assert.equal(readLocalPassBoard('descent2',division,i,true,storage).time[0].name,'Previous')
  assert.equal(readLocalPassBoard('ascent2',division,i,false,storage).time[0].name,'Climbing')
  assert.equal(readLocalPassBoard('ridgeDown2',division,i,false,storage).time[0].name,'City')
  assert.equal(readLocalPassBoard('descent2',division,i+1,false,storage).time[0].name,'Next route')
})

test('safe nickname normalization neither renames another driver nor invents a reference entry',()=>{
  assert.equal(passNickname('  Refl\u202eexCore  '),'ReflexCore')
  assert.equal(passNickname('🙌'.repeat(16)),'🙌'.repeat(14))
  assert.equal(passNickname(' \u200f '),'Driver')
  assert.equal(passNickname(undefined),'Driver')
  assert.deepEqual(readLocalPassBoard('descent2',division,14,false,memory()),emptyTable())
  const storage=memory()
  storage.setItem(slot(14,'descent2','clear',true),JSON.stringify(rows(card('Archived',98000))))
  assert.equal(readLocalPassBoard('descent2',division,14,true,storage).time[0].name,'Archived')
  assert.equal(storage.getItem(slot(14,'descent2','all',true)),undefined,'archive remains read-only')
  assert.deepEqual(readLocalPassBoard('descent2',division,14,false,storage),emptyTable())
})

test('actual complete new-road finishes become local records in both directions, including zero drift',()=>{
  const storage=memory()
  try{
    for(const [index,direction] of [[8,1],[9,-1],[14,1]]){
      const road=mountainRoute(index)
      assert.equal(boardKey(new URL('https://example.test/records-v1/descent2/clear/standard/'+index)),null)
      selectPass(index)
      const g=new Drift(668,1)
      assert(startPass(g,'practice',direction,{preset:'sport'}))
      assert(activatePass(g,{throttle:.55}))
      const table=passTable(direction)
      let finish
      const trace=new PassRun(result=>{
        assert(result.valid,road.name+' finish did not qualify')
        const entry=validFinish({...result,name:passNickname('Road QA')},division)
        assert(entry)
        const current=readLocalPassBoard(table,division,index,false,storage)
        const board=recordFinish(current,entry,32)
        storage.setItem(slot(index,table),JSON.stringify(board))
        finish=entry
      })
      trace.bind(g,index)
      const dt=1/120
      for(let ticks=0;!finish&&ticks<24000;ticks++){
        g.step(dt,passCommand(g,followRoad(g,g.course.curvature,15)))
        stepPass(g)
        trace.tick(g)
      }
      assert(finish,road.name+' did not finish')
      assert.equal(finish.drift,0)
      assert(road.layout===2)
      const read=readLocalPassBoard(table,division,index,false,storage)
      assert.deepEqual(read.time,[finish])
      assert.deepEqual(read.drift,[])
      assert.deepEqual(readLocalPassBoard(table,division,index,true,storage),emptyTable())
      assert.deepEqual(readLocalPassBoard(passTable(-direction),division,index,false,storage),emptyTable())
    }
  }finally{selectPass(0)}
})
