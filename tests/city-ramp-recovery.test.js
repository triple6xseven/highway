import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,ramps,rampLevel,street} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'

const arrivals={'Skyglass':'glass','Roofline':'roofs','Sunrise':'sunrise','Long jump':'long','Moonshot':'lyra'}
const horizontal=p=>[p.x,p.z]

function rollAway(game){
  const p=game.player,[x,z]=horizontal(p)
  for(let i=0;i<8;i++)game.step(1/120,{})
  assert.deepEqual(horizontal(p),[x,z],'no movement when the first contact tick resolves')
  let distance=0
  for(let i=0;i<400&&distance<7;i++){
    game.step(1/120,{throttle:.6})
    distance=Math.hypot(p.x-x,p.z-z)
  }
  assert.equal(game.hits,0)
  assert.ok(distance>=7&&p.v>4,'stock car must pull away normally from the restored lane')
}

for(const name of Object.keys(arrivals)){
  const r=ramps.find(r=>r.name===name),id=arrivals[name],dir=r.dir??1
  const z=r.z+r.d*.27*dir,azimuth=dir>0?0:Math.PI
  const buried={x:r.x,z,azimuth,altitude:elevation(r.x,z),spot:id,ridge:0,climb:0}
  const flank={...buried,x:r.x+r.w*.5+5,altitude:elevation(r.x+r.w*.5+5,z)}

  test(`${name}: Recover rejects a cached ground pose below the ramp and remains stable on repeat`,()=>{
    const game=new City(173,0,'sport')
    assert.ok(game.travel(id,0,flank))
    game.recovery=buried // emulate the stale cached lane from the old resolver
    const spot=game.recoveryPoint()
    assert.ok(spot&&spot!==buried&&street(spot.x,spot.z)<=8)
    assert.ok(game.travel(id,0,spot))
    const again=game.recoveryPoint()
    assert.deepEqual(horizontal(again),horizontal(game.player))
    assert.ok(game.travel(id,0,again))
    rollAway(game)
  })

  test(`${name}: restoring an old parking save below the ramp chooses a stable road pose`,()=>{
    const game=new City(173,0,'sport')
    const park=JSON.parse(JSON.stringify(buried))
    assert.ok(game.travel(park.spot,0,park))
    assert.notDeepEqual(horizontal(game.player),horizontal(park))
    assert.equal(game.lastStop,id)
    assert.ok(street(game.player.x,game.player.z)<=8)
    rollAway(game)
  })

  test(`${name}: a real parked pose on the deck loads unchanged`,()=>{
    const game=new City(173,0,'sport'),p=game.player
    const park={...buried,altitude:rampLevel(r,z)}
    assert.ok(game.travel(id,0,park))
    assert.equal(game.ground.ramp,r)
    game.step(1/120,{})
    assert.deepEqual(horizontal(p),horizontal(park))
    assert.equal(p.altitude,park.altitude)
    assert.equal(game.hits,0)
  })
}
