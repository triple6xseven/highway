import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {elevation,meetSpots} from '../src/city/atlas.js'
import {City,floorAt} from '../src/city/drive.js'
import {chunks,chunkIndex,insideSolid,solidsAt} from '../src/city/blocks.js'
import {paintMeet} from '../src/city/meet-view.js'
import {sites} from '../src/city/street-plan.js'
import {boomLength} from '../src/city/walls.js'

const fixed=meetSpots.filter(m=>m.id!=='marble')
function approach(m,offset){
  const game=new City(1,0,'sport'),x=m.x+offset,z=m.z-16.5
  assert(game.travel(m.id,0,{x,z:z-7,altitude:elevation(x,z-7),azimuth:Math.PI}))
  for(let i=0;i<600&&!game.hits&&game.player.z<z+2;i++)game.step(1/120,{throttle:.65})
  return game
}
test('both grounded supports stop the car at every fixed meet; the gate opening is drivable',()=>{
  for(const m of fixed){
    const z=m.z-16.5
    for(const offset of [-5.9,5.9]){
      const g=approach(m,offset)
      assert.equal(g.hits,1,m.id+' upright, side '+offset)
      assert(g.player.z<z-.425,m.id+' bumper must not pass through the post')
      assert.equal(g.streets.total,0,m.id+' is not a breakaway arch')
    }
    for(const offset of [-2,0,2]){
      const g=approach(m,offset)
      assert.equal(g.hits,0,m.id+' must not wall off the drivable opening')
      assert(g.player.z>=z+2)
    }
  }
})
test('Helios Solar Court chase boom, body, and floor agree with the visible entry at their own heights',()=>{
  const m=fixed.find(m=>m.id==='solar-court'),z=m.z-16.5,y=elevation(m.x,z)
  for(const side of [-1,1]){
    const x=m.x+side*5.9
    const boom=boomLength({x,z:z-3},0,1,y+1.6,1.3,6)
    assert(Math.abs(boom-(3-.425-.37))<1e-8,'camera clips at the padded near face of the post')
    assert(insideSolid(x,y+1,z))
    const parked=new City(1)
    assert(parked.travel(m.id,0,{x,z,azimuth:0,altitude:y}))
    parked.step(1/120,{})
    assert(!insideSolid(parked.player.x,y+1,parked.player.z),'eject an old parking pose from the post even at rest')
    assert.equal(parked.hits,0,'restoring an old pose is not an impact')
    assert(!insideSolid(x-side*.8,y+1,z),'no oversized ground-level collar')
  }
  assert.equal(boomLength({x:m.x,z:z-3},0,1,y+1.6,1.3,6),6,'normal chase camera clears the opening')
  assert.equal(insideSolid(m.x,y+3.99,z),false,'jewels are decoration, not a solid wall')
  assert(insideSolid(m.x,y+4.5,z),'airborne car meets the actual beam')
  assert.equal(floorAt(m.x,z,y+7).y,y+4.30+.41,'the beam has a real landing face')
})
test('contact boxes match emitted masonry; no fixed contact remains after Marble collapses; seeded prop IDs survive',()=>{
  for(const m of meetSpots){
    const z=m.z-16.5,registry=solidsAt(m.x,z).filter(b=>b.meetGate===m.id)
    if(m.id==='marble'){assert.equal(registry.length,0);continue}
    const drawn=[]
    paintMeet({box:(...a)=>drawn.push(a),quad(){},brush(){}},chunks[chunkIndex(m.x,m.z)])
    assert.equal(registry.length,m.id==='promenade'?4:5,m.id)
    for(const b of registry)assert(drawn.some(([x,y,z,w,h,d])=>x===b.x&&y===b.y&&z===b.z&&w===b.w&&h===b.h&&d===b.d),m.id+' only rendered bodies may block')
  }
  const digest=createHash('sha256').update(JSON.stringify(sites.slice(0,11310).map(({id,kind,x,z})=>[id,kind,x,z]))).digest('hex')
  assert.equal(digest,'6727ceef8009a7f0e8b7ca2de101c43fb00a36aa73075e74ec6c17d3c6c48465','all original replay / LAN street prop IDs, classes and locations remain stable')
})
