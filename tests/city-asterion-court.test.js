import test from 'node:test'
import assert from 'node:assert/strict'
import {block,elevation,gates,mapDistrict,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,obstacles} from '../src/city/blocks.js'
import {sites} from '../src/city/street-plan.js'
import {trailClear} from '../src/city/trails.js'
import {districtArt} from '../src/city/district-art.js'
import {dawnDial,paintAsterionCourt} from '../src/city/asterion-court.js'
import {dawnDialFooting} from '../src/city/site-solids.js'
import {City,floorAt} from '../src/city/drive.js'

const tile=chunks[chunkIndex(dawnDial.x,dawnDial.z)]
function capture(tile,paint=paintAsterionCourt){
  const calls=[]
  const rendered=paint({
    quad(...args){calls.push(args)},
    box(...args){calls.push(args)},
    glow(...args){calls.push(['glow',...args])},
    brush(...args){calls.push(['brush',...args])}
  },tile)
  return {calls,rendered}
}

test('Dawn Dial is baked once into Asterion’s existing city tiles with no extra light work',()=>{
  const results=chunks.map(c=>capture(c)).filter(r=>r.rendered)
  assert.equal(results.length,1)
  const {calls,rendered}=capture(tile)
  assert.equal(rendered,true)
  assert.deepEqual(calls,results[0].calls)
  assert.deepEqual(capture(tile).calls,calls,'detail is deterministic across rebuilds')
  const districtCalls=capture(tile,districtArt).calls
  const start=districtCalls.findIndex(call=>JSON.stringify(call)===JSON.stringify(calls[0]))
  assert.ok(start>=0)
  assert.deepEqual(districtCalls.slice(start,start+calls.length),calls,'the live district art path actually paints it')
  assert.equal(mapDistrict(dawnDial.x,dawnDial.z),3)
  assert.ok(calls.every(call=>typeof call[0]!=='string'),'no glow sprites or surface brush writes')
  const triangles=calls.reduce((n,call)=>n+(Array.isArray(call[0])?2:12),0)
  assert.ok(triangles>=90&&triangles<=144)
})

test('the entire court stays between the old columns and clear of all Temple Drift gates',()=>{
  const {calls}=capture(tile)
  const points=calls.flatMap(call=>{
    if(Array.isArray(call[0]))return call.slice(0,4)
    const [x,y,z,w,h,d]=call
    return [[x-w/2,y,z-d/2],[x+w/2,y+h,z+d/2]]
  })
  assert.ok(points.every(p=>p.every(Number.isFinite)))
  const range=axis=>[Math.min(...points.map(p=>p[axis])),Math.max(...points.map(p=>p[axis]))]
  const [x0,x1]=range(0),[z0,z1]=range(2)
  assert.ok(points.every(([x,y,z])=>y>elevation(x,z)))
  // Sample the whole conservative footprint, not just the set of vertices.
  for(let x=x0;x<=x1;x+=.5)for(let z=z0;z<=z1;z+=.5){
    assert.ok(street(x,z)>=25,'no part of the detail reaches the street envelope')
    assert.ok(!trailClear(x,z,1),'no part of the detail reaches a trail')
    assert.ok(Math.abs(x-tile.x)<block*.5&&Math.abs(z-tile.z)<block*.5)
  }
  for(const {x,z,w,d,kind} of obstacles.filter(o=>o.kind!=='sceneProp'))
    assert.ok(x1+2<x-w/2||x0-2>x+w/2||z1+2<z-d/2||z0-2>z+d/2,'clear of static solids')
  for(const {x,z,w,d,radius=Math.max(w,d)} of sites)
    assert.ok(x1+2<x-radius||x0-2>x+radius||z1+2<z-radius||z0-2>z+radius,'clear of interactive props')
  for(const gate of gates.filter(g=>g.event==='drift'))
    assert.ok(x1+2<gate.x-gate.width||z1+2<gate.z||z0-2>gate.z,'clear of challenge gates')
})

test('the painted plinth blocks a car at its real edge, and beside it is clear',()=>{
  const slab=tile.solids.find(s=>s.kind==='sceneProp'&&s.x===dawnDial.x&&s.z===dawnDial.z)
  assert.ok(slab,'the real collision index includes the plinth')
  assert.equal(slab.w,dawnDialFooting.w)
  assert.equal(slab.d,dawnDialFooting.d)
  assert.ok(capture(tile).calls.some(([x,y,z,w,h,d])=>x===slab.x&&z===slab.z&&w===slab.w&&d===slab.d&&Math.abs(y+h-slab.top)<.001))
  function drive(z){
    const game=new City(1),p=game.player
    assert(game.travel('drift',0,{x:-507,z,azimuth:-Math.PI/2}))
    let minX=p.x
    for(let i=0;i<360;i++){
      game.step(1/120,{throttle:.52})
      minX=Math.min(minX,p.x)
      if(game.hits||minX<-514)break
    }
    return {hits:game.hits,minX}
  }
  const impact=drive(dawnDial.z)
  assert(impact.hits>0&&impact.minX>slab.x+slab.w/2,'stop at the visible plinth, not behind its face')
  const bypass=drive(dawnDial.z+3.6)
  assert.equal(bypass.hits,0)
  assert(bypass.minX<-514,'off the visible side there is no invisible wall')
})


test('the Dawn Dial pavement supports the car at its two painted levels, not in the clipped corners',()=>{
  const {x,z}=dawnDial,y=elevation(x,z)
  assert.equal(floorAt(x+7.5,z,y).y,y+.23)
  assert.equal(floorAt(x+6,z,y+.23).y,y+.43)
  assert.equal(floorAt(x+7.5,z+6.5,y).y,elevation(x+7.5,z+6.5))
  assert.equal(floorAt(x+8.01,z,y).structure,null)
  const game=new City(1),p=game.player
  assert(game.travel('drift',0,{x:x+10,z:z+3.6,azimuth:-Math.PI/2}))
  for(let i=0;i<600&&p.x>x+3;i++)game.step(1/120,{throttle:.38})
  assert(p.x<=x+3,'the low paving must not stop a car beside the plinth')
  assert.equal(game.hits,0)
  assert(Math.abs(p.altitude-(y+.43))<.035,'the tyres ride on top of the paving')
})
