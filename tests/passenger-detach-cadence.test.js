import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {CityMatch} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'

function city(host){
  const packets=[],artwork=[]
  const race=new City(605,0,'sport')
  const peer={send(packet){if(packet.type==='cityPose')packets.push(packet);return true}}
  const match=race.match=new CityMatch(602,{},host,{nick:'Driver'},0,peer,new Map(),true)
  const link=match.passenger=new PassengerLink(match,()=>race,{second:who=>artwork.push(who),driver(){}})
  const tick=ms=>{race.time=ms/1000;match.update(race,.01,1000+ms)}
  return {race,link,tick,packets,artwork}
}

for(const host of [true,false]){
  test('parked City '+(host?'host':'guest')+' returns to idle pose cadence after moving split passenger leaves',()=>{
    const {race,link,tick,packets,artwork}=city(host)
    const departing=race.companion={player:{...race.player,v:20},warps:1,match:{}}
    const first=race.sideDriver={friend:{nick:'One'}}
    tick(0)
    assert.equal(packets[0].mate.who,first.friend)
    assert.equal(link.moving,true)
    race.companion=null
    for(let ms=10;ms<2400;ms+=10)tick(ms)
    packets.length=0
    for(let ms=2400;ms<4800;ms+=10)tick(ms)
    assert.equal(packets.length,10,'ten parked snapshots in 2.4 s, not 48 moving snapshots')
    assert(packets.every(p=>!p.mate))
    assert(!link.moving)
    assert.notEqual(link.local,departing)
    assert.deepEqual(artwork,[first.friend,null],'retire the previous local identity exactly once')

    // Even reattaching the very same object starts a new introduction,
    // without resetting the packet sequence the receiver already knows.
    const second=race.sideDriver={friend:{nick:'Two'}}
    race.companion=departing
    tick(4850)
    assert.equal(packets.at(-1).mate.who,second.friend)
    assert(packets.at(-1).mate.seq>1)
    assert.equal(link.moving,true)
  })
}
