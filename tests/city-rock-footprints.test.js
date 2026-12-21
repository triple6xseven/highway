import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,clamp} from '../src/city/atlas.js'
import {obstacles} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {rockProfile} from '../src/city/rock-footprints.js'
import {boomLength} from '../src/city/walls.js'

for(const id of [141,101,226])test('rock '+id+' has no invisible box corner but still stops a car in its visible center',()=>{
  const b=obstacles[id]
  assert.equal(b.kind,'rock')
  assert.ok(rockProfile(b))
  const side=id===226?-1:1,edge=b.x+side*(b.w/2+2.38)
  function drive(centre){
    const game=new City(173,0,'sport'),p=game.player
    const x=b.x+side*(b.w/2+13),z=b.z-(centre?0:side*(b.d/2+.71))
    assert.ok(game.travel('orbital',0,{x,z,azimuth:-side*Math.PI/2,altitude:elevation(x,z)}))
    const warps=game.warps
    for(let i=0;i<1160&&!game.hits&&side*(p.x-edge)>-6;i++){
      game.step(1/120,{throttle:clamp((8-p.v)*.41,0,1)})
    }
    assert.equal(game.warps,warps)
    assert.equal(game.streets.total,0)
    return {hits:game.hits,advance:side*(edge-p.x)}
  }
  const corner=drive(false)
  assert.equal(corner.hits,0)
  assert.ok(corner.advance>=6,'drive at least six metres beyond the old hidden box')
  const visible=drive(true)
  assert.ok(visible.hits>0)
  assert.ok(visible.advance<6)
})

for(const id of [141,101,226]){
  const b=obstacles[id],cornerX=b.x+b.w*.49,cornerZ=b.z-b.d*.49

  test(`rock ${id}: the stock car drops past the empty corner but can land on the crown`,()=>{
    function drop(x,z){
      const game=new City(173,0,'sport'),p=game.player
      assert.ok(game.travel('orbital',0,{x,z,altitude:b.top+2,azimuth:0}))
      // Start a controlled drop above the site to isolate the landing surface
      // from trajectory, boosts and collisions with scenery on the way there.
      Object.assign(p,{altitude:b.top+2,airV:-1,airborne:true,flight:.1,launch:'Drop'})
      for(let n=0;n<460&&p.airborne;n++)game.step(1/120,{})
      assert.deepEqual([p.x,p.z,p.airborne,p.landings,game.hits],[x,z,false,1,0])
      return p.altitude
    }
    const terrain=elevation(cornerX,cornerZ)
    assert.equal(floorAt(cornerX,cornerZ,b.top+.05).y,terrain)
    assert.equal(drop(cornerX,cornerZ),terrain)
    assert.equal(drop(b.x,b.z),b.top)
  })

  test(`rock ${id}: chase camera clears the empty corner and still shortens against stone`,()=>{
    const x=b.x+b.w*.5+2.6,y=elevation(x,b.z)+1.2
    for(const rise of [0,2]){
      assert.equal(boomLength({x,z:cornerZ},1,0,y,rise,6),6)
      const center=boomLength({x,z:b.z},1,0,y,rise,6)
      assert.ok(center>0&&center<6,'the cutback begins at the painted core')
      assert.equal(boomLength({x,z:b.z},1,0,b.top+1.2,rise,6),6,'open sky above the crown')
    }
  })
}
