import test from 'node:test'
import assert from 'node:assert/strict'
import { GhostRun, readGhost, sampleGhost, ghostBook, createGhost } from '../src/ghost.js'
import { Arcade } from '../src/arcade.js'

const mine='1'.repeat(32),other='2'.repeat(32)
const driver={nick:'Driver',variant:1,paint:3,rim:2,stripe:true,hero:2}
function sprint(variant=0,delay=0){
  const race=new Arcade(314159,variant,{seat:0,traffic:false})
  const run=new GhostRun(race.player)
  for(let i=0;i<120;i++){
    race.step(1/120)
    run.step(race.player)
  }
  assert.equal(run.ticks,0)
  for(let i=0;i<delay+6000;i++){
    race.step(1/120,{boost:true,nitro:true})
    if(run.step(race.player))return run.pack({...driver,variant})
    if(i===90){
      // Even long pauses in motion after launch cannot grow the recording.
      for(let j=0;j<delay;j++)run.step(race.player)
    }
  }
  assert.fail('1 km never finished')
}

test('all three cars finish, replay preserves road position and live controls',()=>{
  for(let variant=0;variant<3;variant++){
    const data=sprint(variant),run=readGhost(data)
    assert(run)
    assert.equal(run.data.driver.variant,variant)
    const p={},race=new Arcade(314159,variant,{seat:0,traffic:false})
    for(let i=0;i<run.ticks;i++){
      sampleGhost(run,i,p)
      // The final sample lands exactly on the line regardless of tick overshoot.
      const lastInterval=i+run.interval>run.ticks
      assert(Math.abs(p.s-race.player.s)<(lastInterval?.7:.06))
      assert(Math.abs(p.x-race.player.x)<.01)
      assert(Math.abs(p.airY-race.player.airY)<.38)
      assert(Math.abs(p.nitro-race.player.nitro)<.18)
      race.step(1/120,{boost:true,nitro:true})
    }
    sampleGhost(run,run.ticks+500,p)
    assert.equal(p.s,1000)
    assert.equal(p.v,0)
  }
})

test('adaptive sampling bounds long races within one data channel message',()=>{
  for(const ticks of [0,4000,16000,361000]){
    const data=sprint(1,ticks)
    assert(JSON.stringify({type:'ghost',data}).length<7800)
    const run=readGhost(data)
    assert(run)
    assert(run.frames<=480)
  }
})

test('malformed paths and implausible times cannot enter the leaderboard',()=>{
  const data=sprint()
  for(const invalid of [{ticks:0},{ticks:120},{format:2},{interval:7},{route:'a'.repeat(12000)},
    {route:'@'.repeat(data.route.length)},{route:'A'.repeat(data.route.length)},
    {route:data.route.slice(0,12)+'////'+data.route.slice(16)}]){
    assert.equal(readGhost({...data,...invalid}),null)
  }
  assert.equal(readGhost(null),null)
})

test('personal records survive reload and only strictly faster times replace them',()=>{
  const storage={getItem(){return this.value},setItem(k,v){this.value=v}}
  const book=ghostBook(mine,storage)
  assert(book.keep(mine,sprint(1,3000)))
  assert(book.keep(mine,sprint(1,2000)))
  assert(!book.keep(mine,sprint(1,2000)))
  assert(!book.keep(mine,sprint(1,4000)))
  assert(book.keep(other,sprint()))
  const fresh=ghostBook(mine,storage)
  assert.deepEqual(fresh.list().map(([id])=>id),[other,mine])
  assert.equal(ghostBook(other,storage).list().length,0)
})

test('only a directly accepted player receives the local ghost, never a third party replay',t=>{
  const storage={getItem(){return this.value},setItem(k,v){this.value=v}}
  const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  t.after(()=>{if(prev)Object.defineProperty(globalThis,'localStorage',prev);else delete globalThis.localStorage})
  const book=ghostBook(mine,storage),data=sprint(1,600)
  book.keep(mine,data)
  book.keep('3'.repeat(32),sprint())
  const ghost=createGhost({driverId:mine},()=>{})
  const sent=[]
  const packet={type:'ghost',data:sprint(2)}
  assert(!ghost.receive(packet))
  ghost.connect(other,driver,p=>sent.push(p))
  ghost.connect(other,driver,p=>sent.push(p))
  assert.deepEqual(sent,[{type:'ghost',data}])
  assert(ghost.receive(packet))
  assert(!ghost.receive(packet))
  ghost.disconnect()
  assert(!ghost.receive(packet))
  assert.equal(ghostBook(mine,storage).list().length,3)
})
