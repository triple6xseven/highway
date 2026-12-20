import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {CityMatch,cityProtocol,snapshot} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'
import {QuickLink} from '../src/quick-link.js'

function rollingCity(host=true){
  const successful=[],attempts=[],known=[]
  const peer=new QuickLink({})
  peer.connected=true
  peer.link={open:true,dataChannel:{bufferedAmount:8192},send:text=>successful.push(JSON.parse(text))}
  const send=peer.send.bind(peer)
  peer.send=packet=>{attempts.push(packet);return send(packet)}
  const race=new City(605,0,'sport')
  race.player.mx=1
  const match=race.match=new CityMatch(602,{},host,{nick:'Driver'},0,peer,new Map(),true)
  match.passenger=new PassengerLink(match,()=>race,{second(){},driver:(seat,who)=>known.push([seat,who.nick])})
  const start=performance.now()+1000
  const tick=ms=>{race.time=ms*.001;match.update(race,1/120,start+ms)}
  return {race,match,attempts,successful,known,tick,channel:peer.link.dataChannel}
}

test('Rolling City host and guest pace an empty outgoing companion link while the channel is backed up',()=>{
  for(const host of [true,false]){
    const f=rollingCity(host)
    assert(f.match.openLAN&&f.match.passenger&&!f.race.companion)
    for(let i=0;i<120;i++)f.tick(i*1000/120)
    assert.equal(f.attempts.length,20,'48 ms pacing on 120 Hz callbacks')
    assert(f.attempts.every(p=>p.mate===undefined))
    assert.equal(f.match.passenger.seq,0)
    assert.equal(f.successful.length,0)
    f.channel.bufferedAmount=0
    f.race.player.x=10.4
    f.tick(1000)
    assert.equal(f.successful.length,1)
    assert.equal(f.successful[0].seq,21)
    assert.equal(f.successful[0].car[1],10400)
    assert(!Object.hasOwn(f.successful[0],'mate'))
  }
})

test('An incoming companion creates a remote rider, not outgoing companion work',()=>{
  const f=rollingCity()
  const {match,race}=f
  const remote={...race.player,x:race.player.x+8}
  match.receiveCity({type:'cityPose',id:match.id,version:cityProtocol,seq:1,warp:1,car:snapshot(remote),
    mate:{seq:1,warp:1,car:snapshot({...remote,z:remote.z+8}),who:{nick:'Passenger'}}},1,race)
  assert.equal(match.passenger.peer?.friend.nick,'Passenger')
  assert.equal(race.secondGuest,match.passenger.peer)
  assert.deepEqual(f.known,[[3,'Passenger']])
  assert(!race.companion)
  for(let i=0;i<120;i++)f.tick(i*1000/120)
  assert.equal(f.attempts.length,20)
  assert(f.attempts.every(p=>p.mate===undefined))
  assert.equal(match.passenger.seq,0)
})

test('Attaching a local companion during pressure still sends and retries its actual introduction and motion',()=>{
  const f=rollingCity()
  f.tick(0) // The replaceable attempt was rejected before the second seat joins.
  f.race.companion={player:{...f.race.player,x:12.18},warps:1,match:{localSafeUntil:Infinity}}
  f.race.sideDriver={friend:{nick:'Split partner'}}
  f.tick(8)
  f.race.companion.player.x=12.4
  f.tick(16)
  assert.deepEqual(f.attempts.map(p=>p.seq),[1,2,3])
  assert.equal(f.attempts[1].mate.who.nick,'Split partner')
  assert.equal(f.attempts[1].mate.seq,1)
  assert.equal(f.attempts[1].mate.warp,1)
  assert.equal(f.attempts[2].mate.car[1],12400)
  assert.equal(f.attempts[2].mate.seq,2)
  f.channel.bufferedAmount=0
  f.tick(24)
  assert.equal(f.successful[0].mate.seq,3)
  assert.equal(f.successful[0].mate.car[1],12400)

  f.channel.bufferedAmount=8192
  f.race.companion=null
  f.tick(80);f.tick(88)
  assert.equal(f.attempts.at(-1).mate,undefined)
  assert.equal(f.attempts.length,5,'without outgoing companion data pacing resumes')
})
