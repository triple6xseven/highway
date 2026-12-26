import test from 'node:test'
import assert from 'node:assert/strict'
import {ReplayTape} from '../src/replay/tape.js'
import {linkToRide,parseRide} from '../src/replay/route.js'
import {City} from '../src/city/drive.js'
import {wrap,half} from '../src/city/atlas.js'
import {mountainRoutes} from '../src/mountain-contract.js'
import {Drift} from '../src/drift.js'
import {startPass} from '../src/touge-run.js'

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

test('Replay shares each practice mountain and direction without routing uphill to Time Attack',()=>{
  const base='https://example.org/highway/'
  const tape=new ReplayTape(),hashes=new Set()
  for(const route of mountainRoutes)for(const direction of [1,-1]){
    const run=new Drift(13)
    assert(startPass(run,'practice',direction,{index:route.index}))
    tape.begin(run)
    tape.tick(run,{})
    const link=new URL(linkToRide(tape.read(0),base)).hash
    assert.equal(link,'#ride/downhill/'+route.id+'/'+(direction===-1?'uphill':'downhill'))
    assert.deepEqual(parseRide(link),{id:'downhill',mountain:{index:route.index,name:route.name,direction}})
    hashes.add(link)
  }
  assert.equal(hashes.size,2*mountainRoutes.length)

  const timed=new Drift(13)
  assert(startPass(timed,'attack',1))
  tape.begin(timed)
  tape.tick(timed,{})
  assert.equal(new URL(linkToRide(tape.read(0),base)).hash,'#ride/trial')
  assert.deepEqual(parseRide('#ride/trial'),{id:'tougeEvents',spot:undefined})
  assert.deepEqual(parseRide('#ride/downhill'),{id:'downhill',spot:undefined})
})

test('The retired Gauntlet landing link becomes the ordinary Orbital Descent picker, while the new native route has its own City link',()=>{
  const normal={id:'downhill',mountain:{index:14,name:'Orbital Descent',direction:1}}
  assert.deepEqual(parseRide('#ride/downhill/ridge14/downhill'),normal)
  assert.deepEqual(parseRide('#ride/downhill/ridge14/uphill'),{...normal,mountain:{...normal.mountain,direction:-1}})
  assert.deepEqual(parseRide('#ride/downhill/orbital-gauntlet'),normal)
  assert.deepEqual(parseRide('#ride/city/ridge14'),{id:'city',spot:'ridge14'})
  for(const hash of ['#ride/downhill/orbital-gauntlet/uphill','#ride/downhill/orbital-gauntlet/downhill',
    '#ride/city/orbital-gauntlet','#ride/trial/orbital-gauntlet','#ride/trial/ridge14']){
    assert.equal(parseRide(hash),null,hash)
  }
})

test('Replay route links reject unknown or malformed spots and non-city destinations with spots',()=>{
  assert.deepEqual(parseRide('#ride/city/ridge15'),{id:'city',spot:'ridge15'})
  for(const hash of ['#ride/city/ridge17','#ride/city/unknown-meet','#ride/city/solar--court','#ride/city/solar-court/',
    '#ride/city/solar%2Dcourt','#ride/downhill/relay-yard','#ride/city-test/solar-court',
    '#ride/downhill/ridge99/uphill','#ride/downhill/ridge9','#ride/downhill/ridge9/steep',
    '#ride/downhill/ridge9/uphill/extra','#ride/city/slalom/uphill','#ride/trial/ridge9/uphill']){
    assert.equal(parseRide(hash),null,hash)
  }
})

test('Replay preserves held discrete values, shortest arcs, seam wrapping and route cuts',()=>{
  const game=new City(101)
  const {player}=game,tape=new ReplayTape()
  const record=()=>{for(let n=0;n<6;n++)tape.tick(game,{})}
  Object.assign(player,{x:half-1,z:half-1,s:40,azimuth:3.1,reverse:false,airborne:false,gear:2,v:10})
  record()
  Object.assign(player,{x:1-half,z:1-half,s:50,azimuth:-3.1,reverse:true,airborne:true,gear:5,v:16})
  record()
  Object.assign(player,{ridge:1,climb:270,s:55,altitude:60,gear:6})
  record()
  const frame=tape.read(.025).player
  assert.equal(frame.x,-half)
  assert.equal(frame.z,-half)
  assert.equal(frame.s,45)
  assert.equal(frame.v,13)
  assert.equal(frame.gear,2)
  assert.equal(frame.reverse,false)
  assert.equal(frame.airborne,false)
  assert(Math.abs(Math.abs(frame.azimuth)-Math.PI)<1e-10)
  const cut=tape.read(.075).player
  assert.equal(cut.x,1-half)
  assert.equal(cut.ridge,0)
  assert.equal(cut.gear,5)
  assert.equal(cut.reverse,true)
  assert.equal(cut.airborne,true)
  const after=tape.read(.1).player
  assert.equal(after.ridge,1)
  assert.equal(after.climb,270)
  assert.equal(after.altitude,60)
  assert.equal(after.gear,6)
})
