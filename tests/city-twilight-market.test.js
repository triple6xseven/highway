import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation} from '../src/city/atlas.js'
import {chunks,chunkIndex,insideSolid,solidsAt} from '../src/city/blocks.js'
import {districtArt} from '../src/city/district-art.js'
import {City,floorAt} from '../src/city/drive.js'
import {stepSeconds} from '../src/physics/version.js'

// Existing authored positions, independently of the collision plan.
const locations=[[1050,-92],[90,28],[570,28],[810,268]]
const bounds=({x,y,z,w,h,d})=>[x,y,z,w,h,d]

test('all four drawn market counters own the same two small solids as the painter',()=>{
  const owners=chunks.filter(c=>c.twilightMarket)
  assert.deepEqual(owners.map(c=>[c.twilightMarket.x,c.twilightMarket.z]),locations)
  for(const [x,z] of locations){
    const y=elevation(x,z),owner=chunks[chunkIndex(x,z)],boxes=[]
    districtArt({box(...args){if(args[0]===x&&args[2]===z)boxes.push(args.slice(0,6))},quad(){},glow(){},brush(){}},owner)
    const expected=[[x,y+.07,z,6.6,.91,1.52],[x,y+.99,z,6.9,.12,1.71]]
    assert.deepEqual(boxes.filter(b=>b[3]>6),expected)
    assert.deepEqual(solidsAt(x,z).filter(b=>b.marketCounter).map(bounds),expected)
    assert(insideSolid(x,y+.64,z))
    assert(!insideSolid(x,y+1.6,z),'air above countertop stays open')
    assert(!insideSolid(x,y+.65,z+2),'no collision box around the whole market shade')
    assert.equal(floorAt(x,z,y+1.12).y,y+.99+.12,'the actual countertop can be a landing')
  }
})

function drive(x,z,offset){
  const game=new City(1,0,'sport'),p=game.player
  x+=offset
  assert.ok(game.travel('long',0,{x,z:z+9,azimuth:0,altitude:elevation(x,z+9)}))
  for(let n=0;n<750&&!game.hits&&p.z>=z-5;n++)game.step(stepSeconds,{throttle:.75})
  assert.equal(game.streets.total,0,'no stray prop explains the result')
  return game
}
test('stock City car hits each painted counter; parallel unblocked approaches stay unchanged',()=>{
  for(const [x,z] of locations){
    const hit=drive(x,z,0)
    assert.equal(hit.hits,1,`visible counter at ${x},${z}`)
    assert(Math.abs(hit.player.z-(z+1.71/2+2.38))<.08,'first impact is at the visible front edge')
    const bypass=drive(x,z,5.25)
    assert.equal(bypass.hits,0)
    assert(bypass.player.z<z-5)
  }
})
