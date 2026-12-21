import {test} from 'node:test'
import assert from 'node:assert/strict'
import {elevation} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {CoDrive} from '../src/co-drive.js'
import {City,floorAt} from '../src/city/drive.js'
import {StreetReplay} from '../src/city/street.js'
import {boomLength} from '../src/city/walls.js'
import {cityShelters,tapeBeachShelters,shelterRubbleSeconds} from '../src/city/tape-beach-shelter-plan.js'

const dt=1/120
function travel(g,x,z,a=0){
  assert(g.travel('long',0,{x,z,azimuth:a,altitude:elevation(x,z)}))
}

function impact(g,shade,which,speed){
  const b=shade.posts[which].foundation
  travel(g,b.x-shade.side*14,b.z+Math.sign(b.z-shade.z)*.74,shade.side*Math.PI*.5)
  const p=g.player,first=g.hits,warps=g.warps
  Object.assign(p,{v:speed,mx:shade.side*speed,mz:0})
  Object.assign(p.dynamics,{frontWheel:speed,rearWheel:speed,longitudinal:speed})
  for(let i=0;i<600&&g.hits===first;i++)g.step(dt,{throttle:1})
  assert.equal(g.hits,first+1)
  assert.equal(g.warps,warps)
  return b
}

for(const shade of cityShelters){
  test('City shelter '+shade.id+': actual hard contact at either support breaks its whole structure once',()=>{
    for(const which of [0,1]){
      const g=new City(1,0,'sport'),other=shade.posts[1-which].post
      impact(g,shade,which,27)
      const rubble=g.streets.shelters[shade.id]
      assert.equal(rubble.id,shade.id)
      assert.equal(rubble.at,g.time)
      assert.equal(rubble.x,shade.posts[which].foundation.x)
      assert.equal(Math.sign(rubble.vx),shade.side)
      assert.equal(g.streets.shelters.filter(Boolean).length,1)
      assert(![...g.streets.active.values()].includes(rubble),'not another breakable street prop/score trail')
      assert((g.streets.outgoing(g.time)??[]).every(row=>g.streets.active.has(row[0])),
        'any simultaneous ordinary street knocks retain only their existing wire IDs')
      assert(insideSolid(other.x,other.y+.8,other.z),'original query still describes an intact site')
      assert(!insideSolid(other.x,other.y+.8,other.z,0,false,g.streets.shelters))
      assert.equal(floorAt(other.x,other.z,other.y+other.h+.23,{},g.streets.shelters).structure,null)
      const p={x:other.x-shade.side*3,z:other.z}
      const arm=[p,-shade.side,0,other.y+.6,0,5]
      assert(boomLength(...arm)<5,'intact support can shorten the camera arm')
      assert.equal(boomLength(...arm,g.streets.shelters),5,'fallen support leaves no invisible camera wall')
      travel(g,other.x,other.z)
      const hit=g.hits
      for(let i=0;i<30;i++)g.step(dt,{})
      assert.equal(g.hits,hit)
      assert.strictEqual(g.streets.shelters[shade.id],rubble)
      assert(Math.abs(g.player.x-other.x)<.04,'the unstruck support fell too')
    }
  })
}

test('gentle contact, parking on the slab and walking-speed movement do not knock down a shelter',()=>{
  const shade=tapeBeachShelters[1],g=new City(1,0,'sport')
  impact(g,shade,0,0) // lands just below the normal impact threshold
  assert.equal(g.streets.shelters[shade.id],null)
  travel(g,shade.x-shade.side*2,shade.z)
  const hits=g.hits,warp=g.warps
  for(let i=0;i<480;i++)g.step(dt,{brake:0})
  assert.equal(g.hits,hits)
  assert.equal(g.warps,warp)
  assert.equal(g.streets.shelters[shade.id],null)
})

test('rubble survives 48 seconds, never rebuilds around a parked seat, and scrubs in replay',()=>{
  const shade=tapeBeachShelters[1],g=new City(1,0,'sport'),replay=new StreetReplay()
  impact(g,shade,0,27)
  const rubble=g.streets.shelters[shade.id]
  replay.record(g.streets,g.time)
  const after=g.time+6
  travel(g,shade.x-22,shade.z+35)
  g.time=rubble.at+shelterRubbleSeconds-.2
  g.streets.tick(g,dt)
  assert.strictEqual(g.streets.shelters[shade.id],rubble,'survives beyond the ordinary street debris lifetime')
  g.localRiders=[{remote:{x:shade.x,z:shade.z}}]
  g.time+=1
  g.streets.tick(g,dt)
  assert.strictEqual(g.streets.shelters[shade.id],rubble,'do not rebuild around the other local seat')
  g.localRiders[0].remote.x+=30
  g.time+=1
  g.streets.tick(g,dt)
  assert.equal(g.streets.shelters[shade.id],null)
  replay.record(g.streets,g.time)
  replay.seek(after)
  assert.strictEqual(replay.shelters[shade.id],rubble)
  replay.seek(g.time)
  assert.equal(replay.shelters[shade.id],null)
  replay.seek(rubble.at-.1)
  assert.equal(replay.shelters[shade.id],null)
  replay.seek(after)
  assert.strictEqual(replay.shelters[shade.id],rubble)
})

test('a CoDrive passenger breaks the same shelter for both local City views',()=>{
  const shade=tapeBeachShelters[2],host=new City(1,0,'sport')
  const team=new CoDrive(host,'city',[{nick:'Host',variant:0},{nick:'Passenger',variant:0}],
    {handling:'sport',weather:'clear',analog:{}})
  const guest=team.games[1]
  assert.strictEqual(host.streets.shelters,guest.streets.shelters)
  try{
    impact(guest,shade,1,27)
    const rubble=guest.streets.shelters[shade.id]
    assert.ok(rubble)
    assert.strictEqual(host.streets.shelters[shade.id],rubble)
    const other=shade.posts[0].post
    assert(!insideSolid(other.x,other.y+.8,other.z,0,false,host.streets.shelters),
      'the primary view and physics see the same missing support')
    assert.equal(host.hits,0,'the driver in the other car took no impact')
  }finally{team.disconnect()}
})
