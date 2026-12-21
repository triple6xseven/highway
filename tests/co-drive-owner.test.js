import test from 'node:test'
import assert from 'node:assert/strict'
import {CoDrive} from '../src/co-drive.js'
import {Duel} from '../src/duel.js'
import {CityMatch} from '../src/city/session.js'
import {PassengerLink} from '../src/passenger-link.js'
import {createGame} from '../src/split-game.js'

const saved={handling:'sport',weather:'clear',analog:{}}
const profiles=nick=>[{variant:0,nick:'Host'},{variant:1,nick}]
const no=()=>{}
const roadMatch=id=>{
  const match=new Duel(id,{length:-2},true,{nick:'Guest'},0,()=>true,no)
  match.seat=0
  match.drivers=[match]
  return match
}

test('late split disposal on the same live host removes only the retired companion',()=>{
  const host=createGame('highway',85,0,saved,0)
  host.openLAN={id:host.seed,host:true}
  host.time=2
  const match=host.match=roadMatch(host.seed)
  const wire=match.passenger=new PassengerLink(match,()=>host,{second:no,driver:no})
  const old=new CoDrive(host,'highway',profiles('Old'),saved)
  const oldCar=host.companion
  const current=new CoDrive(host,'highway',profiles('Current'),saved)
  const newCar=host.companion,riders=host.localRiders
  const player=host.player
  assert.notEqual(newCar,oldCar)
  assert.equal(wire.packet(host,1000).who.nick,'Current')

  old.disconnect()
  old.disconnect()
  assert.equal(oldCar.localRiders,undefined)
  assert.equal(host.companion===newCar,true,'the current companion remains attached')
  assert.equal(host.sideDriver,current.primary)
  assert.equal(host.localRiders,riders)
  assert.deepEqual(riders,[current.primary,match])
  assert.equal(wire.packet(host,1050).who.nick,'Current')
  assert.equal(host.match,match)
  assert.equal(host.openLAN.host,true)
  assert.equal(host.player,player)
  assert.equal(host.time,2)

  current.disconnect()
  assert.equal(host.companion,undefined)
  assert.equal(host.sideDriver,undefined)
  assert.equal(host.localRiders,undefined)
  assert.equal(newCar.localRiders,undefined)
  assert.equal(host.match,match)
  assert.equal(host.openLAN.host,true)
})

test('queued steps, syncs and recovery from a retired split cannot alter live inputs or roster',t=>{
  const host=createGame('highway',86,0,saved,0)
  const oldMatch=host.match=roadMatch(86)
  const old=new CoDrive(host,'highway',profiles('Old'),saved)
  const oldGame=old.games[1]
  const current=new CoDrive(host,'highway',profiles('Current'),saved)
  const newMatch=host.match=roadMatch(87)
  current.sync(1500)
  const roster=host.localRiders,currentGame=host.companion
  const previous=old.primary.lastReceived
  const staleStep=t.mock.method(oldGame,'step',()=>{})
  const liveStep=t.mock.method(currentGame,'step',()=>{})
  const input={steer:0,boost:true}

  old.sync(1510)
  old.step(input,1520)
  assert.equal(old.recover(),false)
  assert.equal(staleStep.mock.callCount(),0)
  assert.equal(old.network,oldMatch)
  assert.equal(old.primary.lastReceived,previous)
  assert.equal(host.localRiders,roster)
  assert.deepEqual(roster,[current.primary,newMatch])
  assert.equal(host.companion,currentGame)
  current.step(input,1540)
  assert.equal(liveStep.mock.callCount(),1)
  assert.equal(liveStep.mock.calls[0].arguments[1],input)
})

test('a late City regroup command cannot move the host after its split has been replaced',t=>{
  const host=createGame('city',91,0,saved,0)
  const match=host.match=new CityMatch(91,{length:-5},true,{nick:'Guest'},0,{send:()=>true},new Map(),true)
  const old=new CoDrive(host,'city',profiles('Old'),saved)
  const current=new CoDrive(host,'city',profiles('Current'),saved)
  const travel=t.mock.method(host,'travel',()=>true)
  const safeBefore=match.localSafeUntil

  assert.equal(old.join(0),false)
  assert.equal(travel.mock.callCount(),0)
  assert.equal(match.localSafeUntil,safeBefore)

  assert.equal(current.join(0),true)
  assert.equal(travel.mock.callCount(),1)
  assert.equal(host.match,match)
})
