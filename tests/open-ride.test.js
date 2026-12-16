import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { sameRide,openCard,liveSnapshot,placeGuest,validSnapshot } from '../src/open-ride.js'
import { Arcade } from '../src/arcade.js'
import { Drift } from '../src/drift.js'
import { Duel } from '../src/duel.js'
import { LanLink } from '../src/lan.js'
import { courseLength } from '../src/drift-track.js'

test('Open LAN admission requires the selected ride and frees the seat on departure',t=>{
  const card={driver:{nick:'Rain'},openRide:1,rideId:7,rules:{length:-2}}
  assert(openCard(card))
  assert(!openCard({...card,openRide:2}))
  assert(!openCard({...card,rules:{length:1000}}))
  let arrivals=0,departures=0
  const link=new LanLink({
    preview:()=>card,onOpen:()=>arrivals++,vacant:()=>departures++,extraRequest:()=>assert.fail(),
    request:()=>assert.fail(),onClose:()=>assert.fail()
  })
  link.host=true
  link.peer={destroy(){}}
  t.after(()=>link.close())
  for(let i=1;i<=2;i++){
    const c=Object.assign(new EventEmitter(),{open:true,peer:'visitor',send(data){this.reply=JSON.parse(data)},
      close(){if(this.open){this.open=false;this.emit('close')}}})
    link.watch(c)
    c.emit('open')
    assert.equal(c.reply.data.max,2)
    const knock=ticket=>c.emit('data',JSON.stringify({type:'knock',party:1,data:{nick:'Sky'},...ticket}))
    knock({})
    assert.equal(c.reply.type,'deny')
    knock({openRide:1,rideId:9})
    assert.equal(c.reply.type,'deny')
    knock({openRide:1,rideId:7})
    assert.equal(c.reply.type,'allow')
    assert.equal(arrivals,i)
    assert.equal(link.preview(),undefined)
    c.close()
    assert.equal(link.preview().size,1)
    assert.equal(departures,i)
  }
})
test('Guest joins with correct seed and clock. No free travel, jumps or points',()=>{
  const game=new Arcade(713,0,{seat:1,traffic:true})
  const host={time:108,player:{s:3014,x:1.9,v:44}}
  const state=liveSnapshot(713,host)
  for(const delta of [{v:Infinity},{s:-1},{x:17},{s:1e11},{time:1},{id:714},{v:100},{time:1e10}]){
    assert(!validSnapshot({...state,...delta},713))
  }
  game.match=new Duel(713,{length:-2},false,{},0,()=>true,()=>assert.fail())
  game.match.previous={car:host.player}
  placeGuest(game,state)
  assert.equal(game.time,host.time)
  assert.equal(game.player.s,game.skipped)
  assert.equal(game.player.s-game.skipped+game.warps+game.score+game.player.landings,0)
  assert(game.player.invulnerable>0)
  assert(game.player.s<host.player.s-10 && game.player.s>host.player.s-45)
  assert(!game.traffic.some(c=>Math.abs(c.x-game.player.x)<2 && Math.abs(c.s-game.player.s)<5))
  assert.deepEqual(host.player,{s:3014,x:1.9,v:44})
})
test('Free Drift passes the lap boundary without an MMR result, including late result packets',()=>{
  for(const host of [true,false]){
    const game=new Drift(8)
    const m=game.match=new Duel(8,{length:-1},host,{},0,()=>true,()=>assert.fail())
    m.openLAN=true
    placeGuest(game,{id:8,s:courseLength+13,v:22,time:97,x:1})
    m.update(game,.05,30)
    assert.equal(m.mine.done,false)
    m.receive({type:'result',id:8,winner:1})
    m.receive({type:'state',id:8,car:game.player,done:true,value:100,time:97001})
    assert.equal(m.theirs.done,false)
    assert(!m.finished)
  }
})

test('Global quick play matches the selected ride, never a duel or a full room',()=>{
  const card={rideId:9,openRide:1,size:1,rules:{length:-2,abyss:'crown'}}
  assert(sameRide(card,card.rules))
  assert(!sameRide(card,{length:-2,abyss:true}))
  assert(!sameRide(card,{length:-5}))
  assert(!sameRide({...card,size:2},card.rules))
  assert(!sameRide({...card,openRide:0},card.rules))
  const down={length:-4,direction:1,challenge:false}
  assert(sameRide({...card,rules:down},down))
  assert(!sameRide({...card,rules:{...down,pass:7}},down))
  assert(sameRide({...card,rules:{...down,pass:7}},{...down,pass:7}))
  assert(!sameRide({...card,rules:{...down,direction:-1}},down))
  assert(!sameRide({...card,rules:{...down,challenge:true}},down))
})
