import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs,crest,entryGate} from '../src/city/climbs.js'
import {ridgePoint,validLocation} from '../src/city/ridge-road.js'
import {angle,clamp,elevation,wrap} from '../src/city/atlas.js'
import {Exploration} from '../src/city/exploration.js'
import {tougeCourse} from '../src/touge-track.js'

const ids=['canyon','ridge11','ridge12','ridge13']
for(const id of ids)test('drive in, descend, exit to the street and re-enter: '+id,()=>{
  const g=climbs.find(g=>g.id===id)
  assert.ok(g,'The authored route has a driveable City mouth: '+id)
  const city=new City(1,0,'sport'),p=city.player,book=new Exploration().load(null,[])
  const x=g.x-entryGate.side*g.dir,z=g.z-3*g.dir
  assert(city.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:g.dir>0?Math.PI:0}))
  const initialWarps=city.warps
  assert.equal(p.ridge,0)
  function enter(){
    for(let i=0;i<1400&&!city.portalStart;i++){
      city.step(1/120,{throttle:.65})
      book.visit(city,false)
    }
    assert.equal(city.player,p)
    assert.equal(p.ridge,g.pose)
    assert.ok(city.portalStart&&p.climb>crest&&validLocation(p))
  }
  enter()
  assert.equal(city.warps,initialWarps+1,'Only the original left-lens summit handoff may warp')
  assert(book.passes.has(id))
  const course=tougeCourse(1,g.index)
  const verts=ridgePoint(g,crest-500,0,{})
  assert.equal(verts.width,course.halfWidth,'The City deck and physical rails follow the authored ribbon')
  let minimum=Infinity
  for(let i=0;i<33000&&p.ridge;i++){
    const aim=ridgePoint(g,p.climb-clamp(p.v*.63,4,16),0)
    // Continue straight beyond the bottom of the ramp; a clamped point at
    // station zero must not make the pilot steer back into the tunnel.
    const delta=p.climb<8?angle((g.dir<0?Math.PI:0)-p.azimuth):
      angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
    city.step(1/120,{throttle:clamp(.19+(15-p.v)*.17,0,.7),brake:clamp((p.v-15.04)*.18,0,.54),steer:clamp(delta*3.1,-.97,.97)})
    minimum=Math.min(minimum,p.climb)
    if(p.ridge)assert(validLocation(p),g.name+' floor at '+p.climb)
  }
  assert.equal(p.ridge,0,g.name+' must release the wheels onto City asphalt; last station '+minimum)
  assert.equal(city.warps,initialWarps+1,'No scene reload or teleport at the street exit')
  assert(Math.abs(wrap(p.x-g.x))<6&&Math.abs(wrap(p.z-g.z))<4)
  assert.equal(city.hits,0)
  // Rejoin a second time from the actual public street (not the map or
  // a discovered-only summit button). Same City, driver and discovery.
  assert(city.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:g.dir>0?Math.PI:0}))
  enter()
  assert.equal(book.passes.size,1)
})
