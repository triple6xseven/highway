import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,clamp} from '../src/city/atlas.js'
import {obstacles} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {rockProfile} from '../src/city/rock-footprints.js'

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
