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

test('a stale slower sprint cannot replace a faster personal ghost in another tab',()=>{
  const storage={getItem(){return this.value},setItem(k,v){this.value=v}}
  const fresh=ghostBook(mine,storage),stale=ghostBook(mine,storage)
  const first=sprint(1,600),slower=sprint(1,2000)
  assert(fresh.keep(mine,first))
  assert(!stale.keep(mine,slower))
  assert.equal(stale.get(mine).ticks,first.ticks)
  assert.equal(ghostBook(mine,storage).get(mine).ticks,first.ticks)
})

test('receiving a friend ghost from a stale tab keeps both latest bests',()=>{
  const storage={getItem(){return this.value},setItem(k,v){this.value=v}}
  const fresh=ghostBook(mine,storage),stale=ghostBook(mine,storage)
  const own=sprint(1,600),friend=sprint(2,450)
  assert(fresh.keep(mine,own))
  assert(stale.keep(other,friend))
  const reloaded=ghostBook(mine,storage)
  assert.equal(reloaded.get(mine).ticks,own.ticks)
  assert.equal(reloaded.get(other).ticks,friend.ticks)
})

test('one refused queue enqueue retries the latest personal ghost and disconnect cancels pending offers',t=>{
  const storage={getItem(){return this.value},setItem(k,v){this.value=v}}
  const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  t.after(()=>{if(prev)Object.defineProperty(globalThis,'localStorage',prev);else delete globalThis.localStorage})
  const book=ghostBook(mine,storage),data=sprint(1,1200),latest=sprint(1,600)
  assert(book.keep(mine,data))
  const timers=new Map()
  let seq=0
  const schedule=(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms});return id}
  const tick=()=>{const [key,x]=timers.entries().next().value;timers.delete(key);x.fn()}
  const ghost=createGhost({driverId:mine},()=>{},()=>{},{schedule,cancel:id=>timers.delete(id)})
  const sent=[]
  ghost.connect(other,driver,p=>{sent.push(p.data.ticks);return sent.length>1})
  assert.equal(timers.size,1)
  assert(book.keep(mine,latest))
  tick()
  assert.deepEqual(sent,[data.ticks,latest.ticks])
  assert.equal(timers.size,0)
  ghost.disconnect()
  ghost.connect(other,driver,()=>false)
  const pending=[...timers.values()][0].fn
  ghost.disconnect()
  pending()
  assert.equal(timers.size,0)
})
