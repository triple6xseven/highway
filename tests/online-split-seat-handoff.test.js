import test from 'node:test'
import assert from 'node:assert/strict'
import {CoDrive} from '../src/co-drive.js'
import {Duel} from '../src/duel.js'
import {CityMatch,snapshot,driver} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'
import {createGame} from '../src/split-game.js'

const saved={handling:'sport',weather:'clear',analog:{}},noop=()=>{}
function side(city,host){
  const game=createGame(city?'city':'highway',602,0,saved,host?0:1),packets=[],art=[]
  const peer={send(p){packets.push(JSON.parse(JSON.stringify(p)));return true}}
  const m=game.match=city?new CityMatch(602,{length:-5},host,{nick:'Driver'},0,peer,new Map(),true):
    new Duel(602,{length:-2},host,{nick:'Driver'},0,p=>peer.send(p),noop)
  m.openLAN=true;m.seat=host?0:1;m.remoteSeat=host?1:0;m.drivers??=[m]
  m.passenger=new PassengerLink(m,()=>game,{second:noop,driver:(seat,who)=>art.push(who?.nick??null)})
  return {game,m,art,
    split(name){return new CoDrive(game,city?'city':'highway',[{variant:0,nick:'Local'},{variant:31,nick:name}],saved)},
    pose(ms){game.time=ms/1000; m.update(game,.008,ms);return packets.findLast(p=>p.type===(city?'cityPose':'state'))},
    receive(p){if(city)m.receiveCity(p,m.remoteSeat,game);else m.receive(p)}
  }
}
for(const city of [true,false])for(const host of [true,false])
test((city?'City':'Highway')+' '+(host?'host':'guest')+' closes only its local split; remote seats survive or retire on their own ordered updates',()=>{
  const a=side(city,host),b=side(city,!host),left=a.split('Near'),right=b.split('Far')
  const p1=b.pose(1000)
  a.receive(p1);left.sync(1000)
  const {game,m}=a,far=game.secondGuest,pilot=game.player
  assert.deepEqual(game.localRiders,[left.primary,m,far]);assert.equal(far.friend.nick,'Far')
  left.disconnect()
  assert.deepEqual(game.localRiders,[m,far],'losing this screen must not hide another machine’s second player')
  assert.equal(game.match,m);assert.equal(game.player,pilot)
  const still=b.pose(1250);a.receive(still)
  assert.equal(game.localRiders[1],far)

  right.disconnect()
  const lost=b.pose(1500),empty=b.pose(1750)
  assert(!lost.mate&&!empty.mate)
  a.receive(empty) // first departure-bearing carrier never arrived
  assert.equal(game.secondGuest,undefined,'an accepted single-driver pose retires the remote passenger')
  assert.equal(game.localRiders,undefined)
  a.receive(p1);a.receive(lost);a.receive(still)
  assert.equal(game.secondGuest,undefined,'late movement must not resurrect the departed occupant')

  b.split('Replacement')
  const fresh=b.pose(2000)
  assert.equal(fresh.mate.who.nick,'Replacement');a.receive(fresh)
  assert.equal(game.secondGuest.friend.nick,'Replacement')
  assert.equal(game.localRiders[0],m)
  a.receive(empty)
  assert.equal(game.secondGuest.friend.nick,'Replacement')
  assert.deepEqual(a.art,['Far',null,'Replacement'])
})
test('a split seat swapped between snapshots cannot keep the old name, cabin pose or smoking wheels',()=>{
  const a=side(true,false),b=side(true,true),old=b.split('Old')
  a.receive(b.pose(1000));const departed=a.game.secondGuest
  old.disconnect()
  const next=b.split('New'),p=next.games[1].player
  p.tumblePitch=1.2;p.tumbleRoll=.6
  const arrived=b.pose(1250)
  assert.equal(arrived.mate.who.nick,'New')
  a.receive(arrived)
  const fresh=a.game.secondGuest
  assert.notEqual(fresh,departed);assert.equal(fresh.friend.nick,'New')
  assert.equal(fresh.remote.tumblePitch,1.2);assert.equal(fresh.remote.tumbleRoll,.6)
  assert.equal(fresh.previous.tread,undefined)
  assert.deepEqual(a.game.localRiders,[a.m,fresh])
})
test('an extra relayed City driver cannot withdraw or replace the primary peer’s local passenger',()=>{
  const a=side(true,false),b=side(true,true)
  b.split('Owner');const p=b.pose(1000);a.receive(p)
  const d=a.game.secondGuest,extra=driver({nick:'Other'},3);a.m.drivers.push(extra)
  const original=d.previous
  a.receive({...p,via:3,seq:3,mate:{...p.mate,who:{nick:'Wrong source'},seq:50,car:snapshot({...b.game.player,tumblePitch:.81})}})
  assert.equal(d.previous,original,'another browser does not own this passenger decoder')
  a.receive({...p,via:3,seq:4,mate:undefined});assert.equal(a.game.secondGuest,d)
})

test('same-time road motion can still update; an older equal-time copy cannot undo a confirmed departure',()=>{
  const a=side(false,false),b=side(false,true),pair=b.split('Far')
  const first=b.pose(1000);a.receive(first)
  const d=a.game.secondGuest,second=b.pose(1250)
  a.receive({...second,time:first.time})
  assert.equal(d.sequence,second.mate.seq,'do not stall a live passenger behind the frozen primary clock')
  pair.disconnect()
  const gone=b.pose(1500);a.receive(gone)
  a.receive({...first,time:gone.time,mate:{...first.mate,seq:second.mate.seq+1}})
  assert.equal(a.game.secondGuest,undefined)
})
test('the same player can leave and rejoin a previously warped seat between packets, even if its first introduction is lost',()=>{
  const a=side(true,false),b=side(true,true),old=b.split('Same')
  old.games[1].warps=4
  const p1=b.pose(1000)
  assert(!('seatRun' in p1.mate),'no extra wire field for the initial seat')
  a.receive(p1);const departed=a.game.secondGuest
  old.disconnect()
  const back=b.split('Same'),p=back.games[1].player
  back.games[1].warps=0;p.tumblePitch=.72
  // Local queue accepted the intro; deliberately lose it before receive.
  const lost=b.pose(1250),later=b.pose(1310)
  assert.equal(lost.mate.who.nick,'Same');assert(!later.mate.who)
  a.receive(later);assert.equal(a.game.secondGuest,undefined,'never give new motion to a retired driver')
  a.receive(p1);assert.equal(a.game.secondGuest,undefined)
  const repair=b.pose(3200);a.receive(repair)
  assert.notEqual(a.game.secondGuest,departed);assert.equal(a.game.secondGuest.friend.nick,'Same')
  assert.equal(a.game.secondGuest.previous.warp,0);assert.equal(a.game.secondGuest.remote.tumblePitch,.72)
})
