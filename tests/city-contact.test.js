import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch,introduction,cityAdmission} from '../src/city/session.js'
import {City} from '../src/city/drive.js'
import {distance} from '../src/city/atlas.js'

function pair(){
  const queues=[[],[]]
  const games=[0,1].map(seat=>{
    const peer={seat,send:p=>!!queues[1-seat].push(p)}
    const match=new CityMatch(7,{},seat===0,{variant:1-seat},0,peer,new Map(),true)
    return new City(7,seat,'sport',null,{},match)
  })
  const deliver=()=>games.forEach((g,i)=>{
    while(queues[i].length)g.match.receiveCity(queues[i].shift(),1-i,g)
  })
  const step=()=>{
    for(const g of games)g.match.update(g,.016,performance.now())
    deliver()
    for(const g of games)g.match.contact.step(g,g.match,performance.now())
  }
  return {games,queues,deliver,step}
}

test('Rolling city admission, compact pose validation and one host impulse per impact',()=>{
  const {games:[a,b],queues,deliver,step}=pair()
  const hello=introduction(7,a)
  assert(cityAdmission(hello,7))
  for(const version of ['cg4-a22','cg4-a23','cg4-a24','cg4-a25'])
    assert(!cityAdmission({...hello,version},7),'old rooms must not mix City collision maps')
  assert(!cityAdmission({...hello,car:[...hello.car,1]},7))
  const p=a.player,q=b.player
  b.travel('orbital',1,p)
  b.match.attachRolling(b,hello)
  assert(distance(p.x,p.z,q.x,q.z)>5)
  Object.assign(p,{x:480,z:100,altitude:3,azimuth:0})
  Object.assign(q,{x:480.4,z:104,altitude:3,azimuth:0,mz:-28})
  step()
  const packet=queues[1][0]
  assert.equal(packet.type,'cityHit')
  queues[1].push(packet)
  deliver()
  assert.equal(a.hits,1)
  assert.equal(b.hits,1)
  assert(p.mz<0&&q.mz> -28)
  assert(p.dynamics.yawRate!==0)
  assert.equal(b.match.contact.count,1)
})

test('Vertical clearance, map seam and paused city drivers',()=>{
  const {games:[a,b],step,deliver}=pair()
  Object.assign(a.player,{x:480,z:-1079,altitude:0,azimuth:0})
  Object.assign(b.player,{x:480,z:1077,altitude:5,azimuth:0,mz:19})
  step()
  assert.equal(a.hits,0)
  b.player.altitude=0
  b.match.lastSend=-Infinity
  a.match.away=b.match.localAway=true
  step()
  assert.equal(a.hits,0)
  a.match.away=b.match.localAway=false
  b.match.lastSend=-Infinity
  step()
  deliver()
  assert.equal(a.hits,1)
  assert.equal(b.hits,1)
})

test('Only admitted hosts may call drivers, and a guest can join without gaining distance',()=>{
  const {games:[a,b],queues,deliver,step}=pair()
  a.travel('orbital',0,{x:480,z:100,azimuth:0,altitude:0})
  b.travel('orbital',1,{x:480,z:235,azimuth:0,altitude:0})
  step()
  assert.equal(a.match.meet(a,-1,true),false)
  assert.equal(b.match.meet(b,0,true),false)
  assert(b.match.meet(b,0))
  const before=b.player.s,warp=b.warps
  deliver()
  assert.equal(b.warps,warp+1)
  assert.equal(b.player.s,before)
  assert.equal(b.player.v,0)
  assert(distance(a.player.x,a.player.z,b.player.x,b.player.z)>=5)
  assert(distance(a.player.x,a.player.z,b.player.x,b.player.z)<30)
  b.travel('orbital',1,{x:480,z:300,azimuth:0,altitude:0})
  a.match.trusted=b.match.trusted=()=>true
  step()
  assert(a.match.meet(a,-1,true))
  queues[1].push(queues[1].at(-1))
  deliver()
  assert.equal(b.warps,warp+3)
  assert(distance(a.player.x,a.player.z,b.player.x,b.player.z)<30)
})
