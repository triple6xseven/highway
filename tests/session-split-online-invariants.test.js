import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {CityMatch,introduction} from '../src/city/session.js'
import {CoDrive} from '../src/co-drive.js'
import {setWeather} from '../src/conditions.js'
import {quickRules,handlingFor} from '../src/drive-profile.js'
import {Duel,matchRules} from '../src/duel.js'
import {LanLink} from '../src/lan.js'
import {liveSnapshot,openVersion} from '../src/open-ride.js'
import {PassengerLink} from '../src/passenger-link.js'
import {createGame} from '../src/split-game.js'

const source=file=>readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8')
function section(text,from,to){
  const first=text.indexOf(from),last=text.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Shipping lifecycle hook changed: '+from)
  return text.slice(first,last)
}
const online=source('online'),main=source('main')
const profiles=[{variant:0,nick:'Host'},{variant:1,nick:'Passenger'}]
const saved={handling:'sport',weather:'clear',variant:0,analog:{}}
const no=()=>{}
const cleared=()=>({clear:no,reset:no,cancel:no})

// Real room orchestration/rolling host callback, real match, split and
// LanLink.drop. Fake signalling/admission and UI so no renderer or socket
// participates and a retired link's queued callback can be run on demand.
class LocalLink extends LanLink{
  start(host){this.host=host}
  admit(name){
    const c={peer:name,open:true,packets:[],send(raw){this.packets.push(JSON.parse(raw))},close(){this.open=false}}
    this.connections.set(c.peer,{c,seat:1})
    this.party.links.set(1,c)
    this.link=c
    this.connected=true
    return c
  }
}
const makeRoom=runInNewContext(`
({vars,makeRace,LocalLink,CityMatch,Duel,PassengerLink,matchRules,liveSnapshot,openVersion,
    introduction,quickRules,handlingFor,setWeather,no,cleared})=>{
  const LanLink=LocalLink
  const {worldMode,length}=vars
  let race={},peer=null,open=null,match=null,quick=null,discovery=null,host=true,clean=null
  let phase='drive',method='lan',nextLag=0,friend=null,friendCaps={},ready=false,timer,rules={}
  const seen={closed:[],received:[],started:0,wired:[]}
  const activeRace=()=>race,world=()=>worldMode,groupKey=()=>world()?'globalGroup':'lanGroup'
  const saved={handling:'sport',weather:'clear'}
  const send=message=>peer?.send(message)===true
  const close=reason=>{seen.closed.push(reason);peer?.close();peer=match=null}
  const receive=message=>seen.received.push(message)
  const start=(open,match)=>{
    seen.started++
    race=makeRace(open.id)
    race.openLAN=open
    race.match=match
  }
  const live=({${section(main,'  live(open,match,start){','  save,changeCar:')}}).live
  const begin=({open,match})=>start(open,match),beginCity=(match,open)=>start(open,match)
  const wireCity=match=>seen.wired.push(match)
  const clearInvite=no,stopSearch=no,unlock=no,update=no,waitForLan=no,drawPing=no,showDriver=no
  const clearInterval=no,finishQuick=no,setupConvoy=no,notify=no,sync=no,setRear=no
  const paired=no,extraRequest=no,joined=no,left=no,latency=()=>0,primaryLatency=latency,motionLatency=latency,horn=no
  const el=()=>({}),get=el,room={driveVisible:no},playing=()=>true
  const vinyl={...cleared(),second:no,driver:no},badge={}
  const social=cleared(),crew={...cleared(),members:new Map()},probes=cleared()
  const records=cleared(),away=cleared(),ghost={disconnect:no},friends={unpair:no,token:null}
  const me=()=>({nick:'Host'}),rideCompatibility=()=>'',random=()=>vars.id
  ${section(online,'  function connectRide(start){','  function sendProfile(){')}
  ${section(online,'  function makeLink(Link,extra={}){','  function hideLobby(){')}
  ${section(online,'  function advertise(free=false,instant=false,job=null){','  function setMethod(next){')}
  return {
    seen,
    advertise(){advertise(length,true);return peer},
    replaceHost(newId){peer.close();peer=null;vars.id=newId;advertise(length,true);return peer},
    join(name){friend={nick:name};connectRide();return match},
    get race(){return race},
    get peer(){return peer},
    get open(){return open}
  }
}
`)
function hostRoom(mode,worldMode,id=517){
  const makeRace=id=>createGame(mode,id,0,saved,0)
  return makeRoom({vars:{worldMode,length:mode==='city'?-5:-2,id},makeRace,LocalLink,
    CityMatch,Duel,PassengerLink,matchRules,liveSnapshot,openVersion,introduction,
    quickRules,handlingFor,setWeather,no,cleared})
}

for(const [mode,worldMode] of [['highway',false],['city',true]]){
  test(`Split + ${worldMode?'Global City':'LAN Highway'} keeps the same host and local passenger through join, leave and rejoin`,()=>{
    const room=hostRoom(mode,worldMode),link=room.advertise()
    const {race,open}=room
    assert.equal(link.events.world,worldMode)
    const split=new CoDrive(race,mode,profiles,saved),passenger=race.companion
    Object.assign(race,{time:3.25})
    const {player}=race
    player.v=9
    const position={s:player.s,x:player.x,z:player.z}
    const firstChannel=link.admit('first')
    const match=room.join('First')
    split.sync(1000)
    assert.equal(room.race,race)
    assert.equal(race.match,match)
    assert.equal(race.openLAN,open)
    assert.equal(split.network,match)
    assert.equal(race.localRiders[0],split.primary)
    assert.equal(race.localRiders[1],match)
    assert.equal(match.passenger.match,match)
    assert.equal(match.passenger.packet(race,1000).who.nick,'Passenger')
    assert.equal(firstChannel.packets.at(-1).id,open.id,'initial join pose must use this live host')
    assert.equal(firstChannel.packets.at(-1).time,3.25)

    link.drop(firstChannel)
    split.sync(1050)
    assert.equal(room.peer,link)
    assert(!link.closed)
    assert.equal(link.preview().rideId,open.id,'return the same ride to the directory')
    assert.equal(room.race,race)
    assert.equal(race.player,player)
    assert.equal(race.openLAN,open)
    assert.equal(race.companion,passenger)
    assert.equal(race.match,null)
    assert.deepEqual(race.localRiders,[split.primary])
    assert.equal(match.passenger.moving,false)
    assert.equal(match.passenger.pendingWho,undefined)

    const currentChannel=link.admit('replacement')
    const newer=room.join('Replacement')
    split.sync(1100)
    link.drop(firstChannel)
    assert.notEqual(newer,match)
    assert.equal(room.peer,link)
    assert.equal(link.link,currentChannel)
    assert.equal(race.match,newer)
    assert.equal(race.companion,passenger)
    assert.equal(race.localRiders[1],newer)
    assert.equal(race.time,3.25)
    assert.equal(player.v,9)
    assert.deepEqual({s:player.s,x:player.x,z:player.z},position)
    assert.equal(room.seen.started,1)

    split.disconnect()
    assert.equal(race.companion,undefined)
    assert.equal(race.match,newer,'local teardown must not tear down the online match')
    assert.equal(room.peer,link)
    assert.equal(link.link,currentChannel)
    assert(!link.closed)
  })
}

test('retired host callbacks cannot clear a newer split/room even with a packet for the current ride ID',()=>{
  const room=hostRoom('highway',false)
  const old=room.advertise(),oldRace=room.race
  const oldSplit=new CoDrive(oldRace,'highway',profiles,saved)
  old.admit('first')
  const expired=room.join('First')
  expired.receive({type:'state',id:expired.id,car:{s:1,v:1,x:1},time:0,alive:true})
  assert(expired.previous,'the retired passenger link had a valid driver pose')
  const current=room.replaceHost(room.open.id+1)
  const {race}=room
  const split=new CoDrive(race,'highway',profiles,saved),companion=race.companion
  const channel=current.admit('next')
  const match=room.join('Second')
  split.sync(3000)
  // Reuse the current ride's ID in a queued message. Room identity, not
  // merely an ID comparison on the packet, must filter the old callback.
  const packet={type:'state',id:match.id}
  old.events.onMessage(packet,1)
  old.events.onClose('Old link closed')
  oldSplit.disconnect()
  expired.passenger.receive({seq:1,car:{s:1,v:1,x:1},warp:0,who:{nick:'Retired'}},3000)
  assert.equal(room.seen.received.length,0)
  assert.equal(room.seen.closed.length,0)
  assert.equal(room.peer,current)
  assert.equal(current.link,channel)
  assert(!current.closed)
  assert.equal(race.match,match)
  assert.equal(race.companion,companion)
  assert.equal(race.localRiders[0],split.primary)
  assert.equal(race.localRiders[1],match)
  assert.equal(race.secondGuest,undefined)
  current.events.onMessage(packet,1)
  assert.equal(room.seen.received[0],packet)
})
