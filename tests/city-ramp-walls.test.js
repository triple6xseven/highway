import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp,elevation,ramps,rampLevel} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {rampWalls} from '../src/city/ramp-walls.js'

const arrivals={'Skyglass':'glass','Roofline':'roofs','Sunrise':'sunrise','Long jump':'long','Moonshot':'lyra'}
const run=(r,{x,z,azimuth},limit,done)=>{
  const game=new City(173,0,'sport'),p=game.player
  assert.equal(game.travel(arrivals[r.name],0,{x,z,azimuth,altitude:elevation(x,z)}),true)
  for(let n=0;n<1500&&!game.hits&&!done(p);n++)
    game.step(1/120,{throttle:clamp((limit-p.v)*.41,0,1),steer:clamp(angle(azimuth-p.azimuth)*.9,-.35,.35)})
  assert.equal(game.warps,1,'no adjustments to the pose after travel')
  return game
}

for(const name of Object.keys(arrivals)){
  const r=ramps.find(r=>r.name===name),dir=r.dir??1,goingToTallFace=dir>0?Math.PI:0
  const half=r.w*.5,fromHighSide=r.z-15*dir
  test(`${name}: stock car hits the visible tall ramp face instead of driving underneath it`,()=>{
    const game=run(r,{x:r.x,z:fromHighSide,azimuth:goingToTallFace},15,p=>(p.z-r.z)*dir>4)
    const p=game.player
    assert.equal(game.hits,1)
    assert.ok((p.z-r.z)*dir< -2.35,'the nose stops before the face')
    assert.ok(p.impactSpeed>9&&p.altitude<r.base+.5,'ordinary ground-level collision at speed')
    assert.equal(p.launch,'')
  })

  test(`${name}: sides stop the stock car but a lane beyond the edge remains open`,()=>{
    for(const side of [-1,1]){
      const z=r.z+r.d*.25*dir
      const collision=run(r,{x:r.x+side*(half+10),z,azimuth:-side*Math.PI/2},12,p=>Math.abs(p.x-r.x)<1.5)
      assert.equal(collision.hits,1)
      assert.ok(Math.abs(collision.player.x-r.x)>half+2.3)
      const adjacent=run(r,{x:r.x+side*(half+3),z:fromHighSide,azimuth:goingToTallFace},11,p=>(p.z-r.z)*dir>9)
      assert.equal(adjacent.hits,0)
      assert.ok((adjacent.player.z-r.z)*dir>9,'drive past the ramp from the parallel line')
    }
  })

  test(`${name}: the shallow entry remains open and produces the existing directional launch`,()=>{
    const game=run(r,{x:r.x,z:r.z+(r.d+15)*dir,azimuth:dir>0?0:Math.PI},26,p=>(p.z-r.z)*dir<-.5)
    const p=game.player
    assert.equal(game.hits,0)
    assert.equal(p.launch,name)
    assert.ok(p.airborne&&p.airV>0&&p.altitude>r.base+r.h&&(p.z-r.z)*dir<-.5)
  })
}

test('a crossing above the low skirt clears it rather than hitting an invisible full-height side',()=>{
  const r=ramps.find(r=>r.name==='Long jump'),z=r.z+r.d*.77
  assert.ok(rampLevel(r,z)<r.base+.65)
  const game=new City(173,0,'sport'),p=game.player
  const x=r.x+r.w*.5+2.27
  const setHeight=altitude=>Object.assign(p,{x,z,altitude,azimuth:-Math.PI/2,mx:-8,mz:0})
  setHeight(r.base+1.5)
  rampWalls(game,p.altitude,{},{})
  assert.deepEqual([p.x,p.mx,game.hits],[x,-8,0])
  setHeight(r.base+.05)
  rampWalls(game,p.altitude,{},{})
  assert.equal(game.hits,1)
  assert.ok(p.x>x&&p.mx> -8)
})
