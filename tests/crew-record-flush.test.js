import test from 'node:test'
import assert from 'node:assert/strict'
import {createRecords} from '../src/records.js'
import {Crew} from '../src/crew.js'
import {Duel} from '../src/duel.js'

const id=i=>i.toString(16).padStart(32,'0')
function setup(){
  let stored,writes=0,blocked=false
  const warnings=[],saved={driverId:id(100)},storage={getItem:()=>stored,setItem:(key,raw)=>{
    if(blocked)throw Error('quota')
    stored=raw;writes++
  }}
  const load=()=>createRecords(saved,assert.fail,storage,h=>warnings.push(h))
  const records=load(),crew=new Crew(records)
  for(const seat of [1,2,3]){
    crew.add(seat,{nick:'Guest '+seat},1)
    crew.members.get(seat).book.connect(id(seat),'Guest '+seat,()=>{})
  }
  const duel=new Duel(1,{length:-2},true,{nick:'Guest 1'},0,()=>true,assert.fail)
  records.startRide()
  duel.records=records
  crew.attach(duel,{host:true,primary:1})
  const race={player:{s:0,alive:true,hits:0,landings:0},score:0,skipped:0}
  const tick=(ms,metres=0)=>{
    race.time=ms/1000;race.player.s=metres
    for(const [i,d] of duel.drivers.entries())d.theirs={travel:metres*(i+2),hits:0,jumps:0,points:0}
    duel.update(race,.05,ms)
  }
  return {crew,records,load,warnings,tick,block:v=>{blocked=v},reset:()=>{writes=0},
    get writes(){return writes}}
}

test('online Free Roam archives every seat together, not three competing saves on a due frame',()=>{
  const h=setup()
  h.reset()
  for(let ms=0;ms<=40000;ms+=50)h.tick(ms,ms/50)
  assert.equal(h.writes,9,'first ride then one full archive every five seconds')
  const rows=h.load().list()
  assert.equal(rows.length,3)
  for(const row of rows){
    assert.equal(row.rides,1);assert.equal(row.mine.metres,800)
    assert.equal(row.other.metres,800*(parseInt(row.id,16)+1))
  }
})

test('steady and regressing counters write nothing, including on redundant pause/leave',()=>{
  const h=setup()
  h.tick(0,13)
  h.reset()
  for(let ms=50;ms<=600000;ms+=50)h.tick(ms,ms<320000?13:7)
  h.records.flush();h.crew.reset()
  assert.equal(h.writes,0)
  for(const row of h.load().list())assert.equal(row.mine.metres,13)
})

test('a root lifecycle flush persists a fork-only pending update; quota failure retries even without movement',()=>{
  const h=setup(),extra=h.crew.members.get(3).book
  h.tick(0)
  // Establish an independent due time on the fork, then finish a newer
  // sample shy of the periodic save. No further primary sample is needed.
  extra.sample(.1,{travel:18},null)
  extra.sample(1,{travel:37},null)
  h.reset()
  h.block(true)
  h.records.flush();h.records.flush()
  assert.equal(h.warnings.length,1)
  assert.equal(h.writes,0)
  h.block(false);h.records.flush();extra.flush()
  assert.equal(h.writes,1)
  const row=h.load().list().find(p=>p.id===id(3))
  assert.equal(row.mine.metres,37)
  assert.equal(row.rides,1)
})
