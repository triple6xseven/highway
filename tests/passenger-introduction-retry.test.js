import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch} from '../src/city/session.js'
import {climbs} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {Duel} from '../src/duel.js'
import {PassengerLink} from '../src/passenger-link.js'
import {QuickLink} from '../src/quick-link.js'

for(const mode of ['City','City ridge','Arcade']){
  test(mode+' delivers a split passenger identity with the first accepted pose',()=>{
    const city=mode!=='Arcade'
    const friend={nick:'Driver'},second={nick:'Passenger'},wire=[],art=[]
    const link=new QuickLink({})
    link.connected=true
    link.link={open:true,dataChannel:{bufferedAmount:8192},send:s=>wire.push(JSON.parse(s))}
    const noop=()=>{}
    function endpoint(host){
      const game={city,player:{x:1,v:10,s:2,alive:true},warps:0,skipped:0,score:0,time:0}
      const match=game.match=city?new CityMatch('intro',{},host,friend,0,link,new Map(),true):
        new Duel('intro',{length:-2},host,friend,0,p=>link.send(p),noop)
      match.openLAN=true
      match.passenger=new PassengerLink(match,()=>game,{second:who=>art.push(who),driver:noop})
      return game
    }
    const a=endpoint(true),b=endpoint(false)
    a.sideDriver={friend:second}
    if(mode==='City ridge')Object.assign(a.player,ridgePoint(climbs[0],250))
    a.companion={player:{...a.player},match:{},warps:0}
    const tick=now=>{a.time=now*.001;a.match.update(a,1/120,now)}
    const receive=m=>city?b.match.receiveCity(m,0,b):b.match.receive(m)
    tick(1000)
    assert.equal(wire.length,0)
    a.companion.player.steer=.3
    link.link.dataChannel.bufferedAmount=0
    tick(1048)
    assert.equal(wire.length,1)
    receive(wire[0])
    assert.equal(b.match.passenger.peer?.friend.nick,'Passenger')
    assert.equal(b.match.passenger.peer.previous.car.steer,.3)
    tick(1096)
    assert(!wire[1].mate.who,'no duplicate identity at normal cadence after acceptance')
    assert.deepEqual(art,[second],'a queue retry must not reregister local artwork')
    tick(1192)
    assert.equal(wire[2].mate.who.nick,'Passenger','periodic identity repair remains available')
  })
}
