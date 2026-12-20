import test from 'node:test'
import assert from 'node:assert/strict'
import {ReplayTape} from '../src/replay/tape.js'
import {linkToRide,parseRide} from '../src/replay/route.js'
import {City} from '../src/city/drive.js'
import {wrap,half} from '../src/city/atlas.js'

test('Replay wraps continuously, cuts on jumps between spots and cannot drive the live car',()=>{
  const game=new City(101)
  const tape=new ReplayTape()
  const advance=()=>{for(let n=0;n<6;n++)tape.tick(game,{throttle:.65})}
  game.travel('glass')
  for(let n=0;n<750;n++)advance()
  game.player.x=half-1
  advance()
  game.player.x=1-half
  advance()
  game.travel('slalom')
  advance()
  const initial=structuredClone(game.player)
  assert.equal(tape.duration,30)
  assert(tape.bytes<2*1024*1024)
  assert.equal(wrap(tape.read(29.925).player.x),-half)
  const before=tape.read(29.99)
  assert.equal(before.player.x,1-half)
  assert.equal(before.lastStop,'glass')
  const after=tape.read(30)
  assert.equal(after.player.x,game.player.x)
  assert.equal(after.lastStop,'slalom')
  assert(Math.abs(after.controls.throttle-.65)<.00001)
  after.player.dynamics.ax=123
  after.player.x=512
  assert.deepEqual(game.player,initial)
  const url=new URL(linkToRide(after,'https://example.org/highway/?test=1'))
  assert.deepEqual(parseRide(url.hash),{id:'city',spot:'slalom'})
  assert.equal(parseRide('#ride/city/constructor'),null)
  assert.equal(url.search,'')
})

test('Replay route links round-trip both new city meets',()=>{
  const game=new City(101)
  const tape=new ReplayTape()
  for(const spot of ['solar-court','relay-yard']){
    assert.ok(game.travel(spot))
    tape.begin(game)
    tape.tick(game,{})
    const frame=tape.read(0)
    assert.equal(frame.lastStop,spot)
    const url=new URL(linkToRide(frame,'https://example.org/highway/'))
    assert.equal(url.hash,'#ride/city/'+spot)
    assert.deepEqual(parseRide(url.hash),{id:'city',spot})
  }
})

test('Replay route links reject unknown or malformed spots and non-city destinations with spots',()=>{
  for(const hash of ['#ride/city/unknown-meet','#ride/city/solar--court','#ride/city/solar-court/',
    '#ride/city/solar%2Dcourt','#ride/downhill/relay-yard','#ride/city-test/solar-court']){
    assert.equal(parseRide(hash),null,hash)
  }
})
