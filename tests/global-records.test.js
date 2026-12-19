import test from 'node:test'
import assert from 'node:assert/strict'
import {PassRun} from '../src/pass-run.js'
import {downhillTable,uphillTable,passTable} from '../src/pass-standings.js'
import {conditionKey} from '../src/conditions.js'
import {localBook,cityRecordKey} from '../src/city/records.js'
import {visitKey} from '../src/link/visits.js'
import {applyVisit,expire} from '../bridge/visits.js'
import {boardKey,records,recordsRoute,importBoards} from '../bridge/leaderboard.js'

test('Old local forecasts combine top attempts once, preserving the latest-run rule thereafter',()=>{
  const legacy=(jump,slalom)=>JSON.stringify({flight:jump,lists:{jump:[{name:'Kai',value:jump}],slalom:[{name:'Kai',value:slalom}]}})
  const items=new Map([[cityRecordKey,legacy(300,7200)],[cityRecordKey+conditionKey('rain'),legacy(250,6000)]])
  const store={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)}
  const b=localBook(store,undefined,'mist')
  assert.equal(b.rank('slalom')[0].value,6000)
  assert.equal(b.rank('jump')[0].value,300)
  b.put('jump','kai',210)
  const next=localBook(store,undefined,'mix')
  assert.equal(next.rank('jump')[0].value,210)
  assert.equal(next.flight,300)
  assert.equal(localBook(store,undefined,'rain',true).flight,0)
})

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
  assert.notEqual(boardKey(new URL(base+'radar/mix/standard/orbital')).key,boardKey(new URL(base+'radar/clear/standard/orbital')).key)
  assert.equal(boardKey(new URL(base+'radar/custom/standard/orbital')),null)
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

test('One downhill finish updates independent top time and drift tables on its own pass',async()=>{
  const base='https://test.invalid/records-v1/'+downhillTable+'/clear/standard/'
  const url=base+'7'
  assert.equal(boardKey(new URL(url)).kind,downhillTable)
  const reverse=url.replace(downhillTable,passTable(-1))
  assert.equal(boardKey(new URL(reverse)).kind,uphillTable)
  const sources=[downhillTable,uphillTable,passTable(1,true),passTable(-1,true),'descent1','ascent1']
  const groups=sources.map(kind=>boardKey(new URL(url.replace(downhillTable,kind))).group)
  assert.equal(new Set(groups).size,6)
  assert.notEqual(boardKey(new URL(url)).key,boardKey(new URL(reverse)).key)
  assert.equal(boardKey(new URL(reverse+'0')),null)
  assert.equal(boardKey(new URL(reverse.replace(uphillTable,'uphill'))),null)
  for(const id of ['','01','8','1/foo'])assert.equal(boardKey(new URL(base+id)),null)
  let saved
  const store={async get(){return saved},async put(_,rows){saved=rows},async transaction(write){return write(this)}}
  const submit=(name,time,drift,car,handling='sport')=>records(store,new Request(url,{method:'POST',
    body:JSON.stringify({name,time,drift,car,handling})}),downhillTable)
  await submit('Rain',93000,710,'Riot','pro')
  await submit('Cam',83000,610,'Kaido')
  await submit('Rain',78000,150,'Vesper')
  assert.equal((await submit('Mira',1000,900,'Kaido')).status,400)
  assert.equal((await submit('Mira',45000,900,'Kaido','adrenaline')).status,400)
  assert.deepEqual(saved.time.map(o=>o.time),[78000,83000])
  assert.equal(saved.time[0].car,'Vesper')
  assert.equal(saved.drift[0].car,'Riot')
  assert.equal(saved.drift[0].handling,'pro')
})

test('Global includes all conditions, keeps class records and imports each course only once',async()=>{
  const base='https://test.invalid/records-v1/',key='descent1/mist/adrenaline/3'
  const board=boardKey(new URL(base+key)),data=new Map()
  const standard=boardKey(new URL(base+'descent1/cycle/standard/3'))
  assert.equal(standard.group,board.group)
  assert.notEqual(boardKey(new URL(base+'ascent1/cycle/standard/3')).group,board.group)
  const db={
    get:k=>Array.isArray(k)?new Map(k.map(x=>[x,data.get(x)])):data.get(k),
    put:(k,v)=>typeof k==='string'?data.set(k,v):Object.entries(k).forEach(([a,b])=>data.set(a,b)),
    transaction:fn=>fn(db)
  }
  let reads=0
  const run={name:'Lee',time:92200,drift:480,car:'Kaido',handling:'sport'}
  const source={getByName:id=>({rankHistory(){
    reads++
    if(id===standard.key)return {time:[run],drift:[run]}
  }})}
  await importBoards(db,source,board)
  await importBoards(db,source,board)
  assert.equal(reads,10)
  const request=async (name,time,drift)=>records(db,new Request(base+key+'?scope=all',{method:'POST',
    body:JSON.stringify({name,time,drift,handling:'adrenaline',car:'Riot',weather:'rain'})}),board.kind,board)
  await request('LEE',88300,85)
  const {rows,overall}=await (await request('Kai',83100,33)).json()
  assert.deepEqual(rows.drift.map(o=>o.drift),[85,33])
  assert.deepEqual(overall.time.map(o=>o.name),['Kai','LEE'])
  assert.deepEqual(overall.drift.map(o=>o.name),['Lee','Kai'])
  assert.equal(overall.time[1].weather,'mist')
  assert.equal(overall.time[1].car,'Riot')
  assert.equal(overall.drift[0].car,'Kaido')
  assert.deepEqual(data.get('cycle/standard').time,[run])
  const view=async weather=>{
    const url=new URL(base+'descent1/'+weather+'/adrenaline/3?scope=all&group=handling')
    return (await (await records(db,new Request(url),board.kind,boardKey(url))).json()).rows
  }
  assert.deepEqual((await view('rain')).time.map(row=>row.name),['Kai','LEE'])
  const wet=new URL(base+'descent1/rain/adrenaline/3?scope=all')
  await records(db,new Request(wet,{method:'POST',
    body:JSON.stringify({name:'Lee',time:90400,drift:655,handling:'adrenaline',car:'Kaido'})}),board.kind,boardKey(wet))
  for(const weather of ['clear','rain','cycle','mist','mix']){
    const table=await view(weather)
    assert.deepEqual(table.time.map(row=>row.time),[83100,88300])
    assert.deepEqual(table.drift.map(row=>row.drift),[655,33])
    assert.equal(table.drift[0].car,'Kaido')
  }
})

test('Each lap has its own drift and clock, with no second payment on reversing or rewinding',()=>{
  const p={s:0,slip:.29,v:25,variant:0,dynamics:{rearLoad:4400,rearSlip:-.17,longitudinal:24}}
  const g={player:p,handling:'sport',warps:0,time:0,hits:0,resetChain(){}}
  const results=[],run=new PassRun(r=>results.push(r))
  run.bind(g,3)
  function drive(ticks,d=.2){
    for(let i=0;i<ticks;i++){
      p.s+=d
      g.time+=1/120
      run.tick(g)
    }
  }
  drive(800)
  const score=run.score
  assert(score>0)
  const clock=run.elapsed
  assert(run.recover(g,game=>{game.warps++;game.player.x=0}))
  assert(run.valid&&run.score===score&&run.elapsed===clock)
  drive(220,-.2)
  drive(220)
  assert.equal(run.score,score)
  drive(11201)
  assert.equal(results.length,1)
  assert(results[0].valid&&results[0].time>100000&&results[0].drift>score)
  assert(run.score===0&&run.elapsed<100)
  drive(900)
  g.warps++
  p.s-=20
  drive(11210)
  assert.equal(results.length,2)
  assert(!results[1].valid)
})
