import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel,localDriverProfile,profile} from '../src/duel.js'
import {Crew} from '../src/crew.js'
import {CityMatch} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'
import {PrintLink} from '../src/vinyl-wire.js'
import {PrintCache,printWire} from '../src/vinyl-book.js'
import {liveries} from '../src/vinyl.js'
import {signatureKit} from '../src/body-kit-code.js'

const ink='aa55aa55aa55aa55',noop=()=>{}
const kit=signatureKit(),look={color:0xaa44ff,effect:'stars'}
const saved={nick:'Taxi',variant:2,hero:1,plate:'NIGHT',
  tunes:{2:{paint:2,rim:2,stripe:true,coat:0xabcdef,kit,ink,gearbox:{private:true}}},
  nitroLooks:{1:{effect:'hearts'},2:look},tuning:{2:{power:999}}}
const wire=x=>JSON.parse(JSON.stringify(x))
const oldProfile={nick:'Taxi',hero:1,variant:2,ink,kit,coat:0xabcdef,paint:2,rim:2,stripe:true,plate:'NIGHT'}

test('one selected look crosses host, extra-seat roster and relay without sharing garage or physics data',()=>{
  const expected={...oldProfile,nitroLook:look}
  const published=localDriverProfile(saved)
  assert.deepEqual(published,expected)
  const host=new Crew({fork:()=>({})}),guest=new Crew({})
  host.add(2,wire(published),1)
  host.write({multi:true,host:true,broadcast:m=>guest.read(wire(m.list))})
  const other=guest.members.get(2).who
  assert.deepEqual(other,expected)
  assert(Object.isFrozen(other.nitroLook))
  assert.equal(localDriverProfile(saved,'Other',1).nitroLook.effect,'hearts')
  assert.equal(localDriverProfile(saved,'Stock',0).nitroLook,undefined)
  assert.equal(profile(oldProfile).nitroLook,undefined)
  assert.deepEqual(profile({...published,nitroLook:{effect:'stock',color:null}}),oldProfile)
})

test('remote look rejects inherited/accessor fields and ignores attempted boost, assets and unbounded properties',()=>{
  const accessor={get nitroLook(){assert.fail('profile executed a getter')}}
  for(const look of [null,[],true,{}, {effect:'bogus',color:1.9}, Object.create({effect:'stars'}),
    {get color(){assert.fail('look executed a getter')}}]){
    assert.deepEqual(profile({...oldProfile,nitroLook:look,nitro:1,asset:'arbitrary'}),oldProfile)
  }
  assert.equal(profile(accessor).nitroLook,undefined)
  const tint=profile({...oldProfile,nitroLook:{color:0,effect:'bad',uri:'x'.repeat(10000)}})
  assert.deepEqual(tint.nitroLook,{color:0,effect:'stock'})
  assert.deepEqual(profile({...oldProfile,nitroLook:{effect:'hearts',color:0x1000000}}).nitroLook,{color:null,effect:'hearts'})
})

for(const [mode,city,length] of [['City',true,-5],['Highway',false,-2],['open Downhill',false,-4]]){
  test(mode+' receives separate host/passenger appearances, physical nitro activation and parked release',()=>{
    const primary=localDriverProfile(saved),second=localDriverProfile(saved,'P2',1),packets=[]
    function endpoint(host){
      const car={s:2,x:1,v:10,alive:true,nitro:0}
      const game={city,player:car,time:0,skipped:0,score:0,warps:0}
      const send=message=>{packets.push(wire(message));return true}
      const match=game.match=city?new CityMatch('art',{},host,profile(wire(primary)),0,{send},new Map(),true):
        new Duel('art',{length},host,profile(wire(primary)),0,send,noop)
      match.openLAN=true
      match.passenger=new PassengerLink(match,()=>game,{second:noop,driver:noop})
      return game
    }
    const a=endpoint(true),b=endpoint(false)
    a.sideDriver={friend:second}
    a.companion={player:{...a.player},match:{},warps:0}
    const frame=now=>{
      a.time=now*.001
      a.match.update(a,1/120,now)
      const m=packets.shift()
      assert(m)
      if(city)b.match.receiveCity(m,0,b)
      else b.match.receive(m)
      return m
    }
    a.companion.player.nitro=.625
    const introduced=frame(1000)
    const passenger=b.match.passenger.peer
    assert.deepEqual(b.match.friend,primary);assert.deepEqual(passenger.friend,second)
    assert.equal(b.match.previous.car.nitro,0);assert.equal(passenger.previous.car.nitro,.625)
    assert(!JSON.stringify(introduced.car).includes('stars'))
    a.player.nitro=.75;a.companion.player.nitro=0
    const next=frame(1100)
    assert.equal(next.mate.who,undefined)
    assert.equal(b.match.previous.car.nitro,.75);assert.equal(passenger.previous.car.nitro,0)
    a.match.localAway=true;a.companion.player.nitro=1
    frame(1500)
    assert.equal(b.match.previous.car.nitro,0);assert.equal(passenger.previous.car.nitro,0)
  })
}

test('if a vinyl owner leaves during transfer restart from a remaining advertised route, never splice peers',()=>{
  const cache=new PrintCache(),link=new PrintLink(noop,cache)
  link.park(true)
  link.driver(1,{ink})
  link.driver(2,{ink})
  const art=printWire(Array.from({length:9},()=>liveries[0].layers).flat())
  assert(art.length>2304)
  const frame=(at,text)=>({id:ink,at,size:art.length,data:text??art.slice(at,at+2304)})
  link.receive(frame(0),1,true)
  link.driver(1,null)
  assert.deepEqual(link.pulls.get(ink),{via:2,size:0,text:'',next:0,tries:0})
  link.receive(frame(2304),1,true)
  link.receive(frame(0),1,true)
  assert.equal(link.pulls.get(ink).text,'')
  for(let i=0;i<art.length;i+=2304)link.receive(frame(i),2,true)
  assert.equal(cache.records.get(ink),art)
  assert.equal(link.pulls.size,0)
})
