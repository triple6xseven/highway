import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {localBook} from '../src/city/records.js'
import {wrap,size} from '../src/city/atlas.js'

test('All five stock cars clear Glassline and the three rooftops at full throttle',()=>{
  for(let i=0;i<5;i++)for(const id of ['glass','roofs']){
    const race=new City(101,i)
    race.events=new CityChallenges(localBook(),'Nori',true,()=>{})
    race.travel(id)
    assert.equal(race.handling,'sport')
    const p=race.player
    for(let n=0;n<2400&&p.z> -170;n++)race.step(1/120,{throttle:1})
    assert(p.z<=-170&&p.hits===0)
    if(id==='roofs')assert.equal(p.landings,3)
    assert(race.events.book.found.has(id))
    assert(Math.abs(wrap(p.z+size)-p.z)<1e-8)
  }
})

test('City scores replace a nickname, survive reload and respect local opt-out and teleport',()=>{
  let raw
  const store={setItem:(_,s)=>raw=s,getItem:()=>raw}
  const book=localBook(store)
  const race=new City(101)
  const events=race.events=new CityChallenges(book,'Nori',true,()=>{})
  const go={throttle:1}
  race.travel('orbital')
  for(let i=0;i<1800&&race.player.z> -210;i++)race.step(1/120,go)
  assert(book.rank('radar')[0].value>1500)
  book.put('radar','nori',1035)
  assert.deepEqual(localBook(store).rank('radar'),[{name:'nori',value:1035}])
  race.travel('slalom')
  for(let i=0;i<900&&race.player.z> -452;i++)race.step(1/120,go)
  assert.equal(events.slalom,1)
  race.travel('long')
  assert.equal(events.slalom,0)
  for(let i=0;i<1800&&!race.player.airborne;i++)race.step(1/120,go)
  assert(race.player.airborne)
  race.travel('dawn')
  events.toggle(race,false)
  for(let i=0;i<2000&&race.player.z> -160;i++)race.step(1/120,go)
  assert(race.player.z< -148)
  assert.equal(book.flight,0)
  assert.equal(book.rank('radar')[0].value,1035)
})
