import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyBook,dailyRide,DailyAttempt} from '../src/city/daily.js'
import {cityRecordKey,localBook} from '../src/city/records.js'

const memory=()=>{
  const data=new Map()
  return {data,getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)}
}
function finishDaily(book,day,ms){
  const route=dailyRide(day*86400000),game={time:0,hits:0,warps:0,player:{airY:0,v:24}}
  const sent=[]
  const run=new DailyAttempt(route,game,book,(score,which)=>sent.push([score,which]))
  for(const [i,target] of route.gates.entries()){
    game.time=1.05+i*ms/1000/(route.gates.length-1)
    Object.assign(game.player,{x:target.x,z:target.z-1})
    run.tick(game,target.x,target.z+1,.1)
  }
  assert.equal(run.status,'done')
  assert.deepEqual(sent,[[ms,day]],'local PB does not change submission')
  return run.record
}

test('two daily finishers cannot replace a faster PB or erase another day',()=>{
  const store=memory(),a=dailyBook(store),b=dailyBook(store),day=22000
  assert.equal(finishDaily(a,day,10000),true)
  assert.equal(finishDaily(b,day,12000),false)
  assert.equal(finishDaily(b,day+1,17400),true)
  assert.equal(finishDaily(a,day,9500),true)
  assert.equal(b.best(day),9500)
  const reload=dailyBook(store)
  assert.equal(reload.best(day),9500)
  assert.equal(reload.best(day+1),17400)
  assert.deepEqual([...store.data.keys()],['highway.city.daily.1'])
})

test('daily limits reject invalid writes and keep bounded, valid records',()=>{
  const store=memory(),key='highway.city.daily.1'
  store.setItem(key,JSON.stringify([[22000,800],[22000,700],[22001,NaN],[22002,55001],['22003',2000]]))
  const book=dailyBook(store)
  assert.equal(book.best(22000),700)
  for(const [day,ms] of [[22000,500],['22000',700],[22000,55001],[Infinity,900],[22000,800.1]])assert.equal(book.record(day,ms),false)
  for(let i=0;i<20;i++)assert.equal(book.record(22500+i,5000),true)
  assert.equal(JSON.parse(store.getItem(key)).length,14)
  store.setItem(key,'['+' '.repeat(4096)+']')
  assert.equal(dailyBook(store).best(22519),null)
})

test('sequential saves from stale City tabs preserve other records and merge discovered stops',()=>{
  const store=memory(),a=localBook(store),b=localBook(store),c=localBook(store,undefined,'clear',true)
  assert.equal(a.put('radar','Kai',2200),true)
  assert.equal(a.discover('orbital'),true)
  assert.equal(b.put('jump','Mira',610,true),true)
  assert.equal(b.discover('ridge10'),true)
  assert.equal(c.discover('pulse'),true)
  assert.equal(b.discover('orbital'),false,'a stop found in another tab is no longer new')
  assert.equal(a.put('radar','kai',1900),true,'local boards keep latest attempt even if slower')
  const reload=localBook(store)
  assert.deepEqual(reload.rank('radar'),[{name:'kai',value:1900}])
  assert.deepEqual(reload.rank('jump'),[{name:'Mira',value:610}])
  assert.equal(reload.flight,610)
  assert.deepEqual([...reload.found].sort(),['orbital','pulse','ridge10'])
  const hot=localBook(store,undefined,'clear',true)
  assert.deepEqual(hot.rank('radar'),[])
  assert.deepEqual([...hot.found].sort(),['orbital','pulse','ridge10'])
  assert.deepEqual([...store.data.keys()].sort(),['.combined','.combined.adrenaline2','.stops'].map(k=>cityRecordKey+k))
})
