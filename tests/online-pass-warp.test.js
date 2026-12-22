import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel} from '../src/duel.js'
import {createGame,restartLocalPass} from '../src/split-game.js'
import {CoDrive} from '../src/co-drive.js'
import {PassengerLink} from '../src/passenger-link.js'
import {resetPassCar} from '../src/ride-contact.js'
const no=()=>{},rules={length:-4,challenge:false,physics:'sport'},saved={handling:'sport',weather:'clear',analog:{}}
function setup(host){
  const g=createGame('downhill',700,0,saved,host?0:1,1,1),wire=[]
  const match=g.match=new Duel(700,rules,host,{nick:'Driver'},0,p=>{wire.push(structuredClone(p));return true},no)
  match.openLAN=true;match.seat=host?0:1;match.remoteSeat=host?1:0;match.drivers=[match]
  match.passenger=new PassengerLink(match,()=>g,{second:no,driver:no})
  return {g,match,send(ms){g.time=ms/1000;match.update(g,1/120,ms);return wire.at(-1)}}
}
test('in a shared downhill the passenger interpolates ordinary samples but snaps once, upright, on its own Retry',()=>{
  const a=setup(true),b=setup(false),split=new CoDrive(a.g,'downhill',[{nick:'P1',variant:0},{nick:'P2',variant:31}],saved)
  const seat=split.games[1],p=seat.player
  p.s=210;p.tumbleRoll=.43;p.tumblePitch=1.2
  b.match.receive(a.send(1000));const peer=b.g.secondGuest
  assert.equal(peer.remote.s,210);assert.equal(peer.remote.tumblePitch,1.2)
  p.s=215;p.tumblePitch=1.4
  b.match.receive(a.send(1090))
  assert.equal(peer.remote.s,210,'a normal packet must not snap the body')
  peer.animateRemote(b.g,.008,peer.lastReceived)
  assert(peer.remote.s>210&&peer.remote.s<215)
  assert(peer.remote.tumblePitch>1.2&&peer.remote.tumblePitch<1.4)
  assert(restartLocalPass(seat,5.7,2000))
  b.match.receive(a.send(2000))
  assert.equal(peer.remote.s,0);assert.equal(peer.remote.tumblePitch,0);assert.equal(peer.remote.tumbleRoll,0)
})
for(const host of [true,false])test('open Pass '+(host?'host':'guest')+' publishes the Retry epoch; a delayed pre-recovery pose cannot pull the driver across the mountain',()=>{
  const a=setup(host),b=setup(!host),p=a.g.player
  p.s=1280;p.tumbleRoll=-1.1;p.tumblePitch=1.23
  const old=a.send(1000)
  assert(!('warps' in old),'ordinary original Pass samples need no additional word')
  b.match.receive(old)
  for(let i=0;i<80;i++)b.match.animateRemote(b.g,.016,b.match.lastReceived)
  assert(b.match.remote.s>1270&&b.match.remote.tumblePitch>1.22)
  resetPassCar(a.g,true,1.9);a.match.lastSend=-Infinity
  const reset=a.send(1000)
  assert(reset.warps>0,'same clock instant, different physical generation')
  b.match.receive(reset)
  assert.equal(b.match.remote.s,0);assert(Math.abs(b.match.remote.x-1.9)<1e-8)
  assert.equal(b.match.remote.tumbleRoll,0);assert.equal(b.match.remote.tumblePitch,0)
  b.match.receive(old)
  assert.equal(b.match.previous.warps,reset.warps);assert.equal(b.match.previous.car.s,0)
  p.s=3;b.match.receive(a.send(1060))
  assert.equal(b.match.remote.s,0,'only the transition may snap, not every later sample')
  b.match.animateRemote(b.g,.008,b.match.lastReceived)
  assert(b.match.remote.s>0&&b.match.remote.s<3)
})
