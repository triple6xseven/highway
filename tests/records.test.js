import test from 'node:test'
import assert from 'node:assert/strict'
import { createRecords } from '../src/records.js'

function phone(name){
  const files=new Map()
  const preferences={nick:name}
  const notices=[]
  const storage={
    getItem:key=>files.get(key),
    setItem:(key,value)=>files.set(key,value)
  }
  let saves=0
  const load=()=>createRecords(preferences,()=>{saves++},storage,text=>notices.push(text))
  return {load,files,preferences,storage,notices,get saves(){return saves}}
}

function connect(a,b,nameA='Nova',nameB='Riko'){
  const sent=[]
  a.connect(b.id,nameB,message=>sent.push(structuredClone(message)))
  b.connect(a.id,nameA,message=>sent.push(structuredClone(message)))
  assert.equal(sent.length,2)
  assert.equal(sent[0].for,b.id)
  assert.equal(sent[1].for,a.id)
  b.receive(sent[0])
  a.receive(sent[1])
  return sent
}

test('ratings count completed duels only, survive a reload and follow profile IDs through renames',()=>{
  const home=phone('Nova'),away=phone('Riko')
  const a=home.load(),b=away.load()
  assert.match(a.id,/^[a-f0-9]{32}$/)
  assert.notEqual(a.id,b.id)
  assert.equal(home.saves,1)
  assert.deepEqual(a.totals(),{wins:0,losses:0,draws:0,rating:1000})
  assert.equal(a.finish(0),undefined)
  connect(a,b)
  assert.deepEqual(a.finish(0),{rating:1020,delta:20})
  assert.deepEqual(b.finish(1),{rating:980,delta:-20})
  assert.deepEqual(a.finish(-1),{rating:1020,delta:0})
  assert.deepEqual(b.finish(-1),{rating:980,delta:0})
  a.reset()
  b.reset()
  assert.equal(a.stats(),null)
  const next=home.load(),other=away.load()
  assert.equal(next.id,a.id)
  assert.equal(other.id,b.id)
  assert.equal(home.saves,1)
  connect(other,next,'Riko II','Nova II')
  assert.equal(next.list().length,1)
  assert.equal(next.stats().nick,'Riko II')
  assert.equal(other.stats().nick,'Nova II')
  assert.deepEqual(next.totals(),{wins:1,losses:0,draws:1,rating:1020})
  assert.deepEqual(other.totals(),{wins:0,losses:1,draws:1,rating:980})
  assert.equal(next.stats().rating,other.totals().rating)
  assert.equal(other.stats().rating,next.totals().rating)
})

test('rejoining merges both ends of a partial ride, keeping earned distance and the highest score exactly once',()=>{
  const home=phone('Nova'),away=phone('Riko')
  const a=home.load(),b=away.load()
  connect(a,b)
  a.startRide()
  b.startRide()
  const local={travel:117,hits:1,jumps:1,points:155}
  const remote={travel:280,hits:4,jumps:3,points:432}
  a.sample(5,local,{...remote,travel:265,hits:3,points:301})
  b.sample(4,remote,{...local,travel:81,jumps:0})
  a.leaveRide()
  b.leaveRide()
  a.reset()
  b.reset()
  const next=home.load(),other=away.load()
  const [toOther,toNext]=connect(next,other)
  next.receive(toNext)
  other.receive(toOther)
  const expected={wins:0,metres:117,hits:1,jumps:1,best:155}
  assert.deepEqual(next.stats().mine,expected)
  assert.deepEqual(next.stats().other,{wins:0,metres:280,hits:4,jumps:3,best:432})
  assert.deepEqual(other.stats().mine,next.stats().other)
  assert.deepEqual(other.stats().other,expected)
  assert.equal(next.stats().rides,1)
  assert.equal(other.stats().rides,1)
  next.startRide()
  next.sample(1,{travel:18,hits:1,points:50},null)
  next.sample(3,{travel:19,hits:1,points:52},null)
  // Late packets from the previous exchange cannot overwrite a live ride.
  next.receive({...toNext,other:{wins:12,metres:2000}})
  next.leaveRide()
  const final=next.stats()
  assert.equal(final.rides,2)
  assert.deepEqual(final.mine,{...expected,metres:136,hits:2})
  assert.equal(next.totals().rating,1000)
  next.reset()
  other.reset()
  connect(other,next)
  assert.deepEqual(other.stats().other,final.mine)
  assert.equal(other.stats().rides,2)
})

test('a stale device receives a missed result on reconnect without leaking other driver records',()=>{
  const home=phone('Vela'),away=phone('Mira')
  const a=home.load(),b=away.load(),friend=phone('Guest').load()
  connect(a,friend)
  a.finish(0)
  friend.finish(1)
  a.reset()
  const [sent]=connect(a,b)
  assert.equal(sent.away,1)
  assert.equal(sent.mine.wins,0)
  assert.equal(b.stats().rating,1020)
  assert(!JSON.stringify(sent).includes(friend.id))
  assert.equal(b.list().length,1)
  a.finish(0)
  // Restore B from the snapshot just before the host delivered the result.
  const stale=away.load()
  assert.equal(stale.totals().rating,1000)
  a.reset()
  const [replay]=connect(a,stale)
  stale.receive(replay)
  assert.deepEqual(stale.totals(),{wins:0,losses:1,draws:0,rating:980})
  assert.equal(stale.stats().rating,1040)
  assert.equal(a.stats().rating,980)
  assert.deepEqual(away.load().totals(),stale.totals())
})

test('three concurrent guest records keep distinct ride baselines in one persistent host profile',()=>{
  const store=phone('Host')
  const h=store.load(),links=[h,h.fork(),h.fork()]
  const guests=['One','Two','Three'].map(n=>phone(n).load())
  for(const [i,link] of links.entries()){
    assert.equal(link.id,h.id)
    connect(link,guests[i],'Host','Driver '+i)
    link.startRide()
  }
  for(const time of [1,2,7]){
    for(const [i,link] of links.entries()){
      link.sample(time,{travel:25*time,hits:1,points:230},{travel:(i+2)*time,hits:i,points:110*i})
    }
  }
  for(const i of [1,2,0])links[i].reset()
  const restored=store.load()
  assert.equal(restored.list().length,3)
  assert.equal(store.saves,1)
  for(const [i,guest] of guests.entries()){
    const entry=restored.list().find(row=>row.id===guest.id)
    assert.equal(entry.rides,1)
    assert.equal(entry.mine.metres,175)
    assert.equal(entry.other.metres,(i+2)*7)
    assert.equal(entry.other.hits,i)
    assert.equal(entry.other.best,110*i)
  }
})

test('unrelated or malformed stats packets have no effect and unavailable storage keeps the session playable',()=>{
  const phoneA=phone('Vela')
  phoneA.storage.setItem=()=>{throw new Error('Storage unavailable')}
  const a=phoneA.load(),b=phone('Vega').load()
  a.connect(a.id,'Self',assert.fail)
  a.connect('invalid','Unknown',assert.fail)
  assert.equal(a.stats(),null)
  const [,packet]=connect(a,b)
  for(const bad of [{from:a.id},{for:b.id},{from:null}])a.receive({...packet,mine:{wins:42},...bad})
  a.receive({...packet,mine:{wins:-1,metres:Infinity,hits:2.5,jumps:1e19,best:'999'},rides:-5,draws:'4'})
  assert.deepEqual(a.stats().other,{wins:0,metres:0,hits:0,jumps:0,best:0})
  assert.equal(a.stats().rides,0)
  assert.equal(a.stats().draws,0)
  a.finish(0)
  a.reset()
  assert.equal(a.totals().rating,1020)
  assert.equal(phoneA.notices.length,1)
})
