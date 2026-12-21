import test from 'node:test'
import assert from 'node:assert/strict'
import {block,elevation,gates,mapDistrict,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,obstacles} from '../src/city/blocks.js'
import {sites} from '../src/city/street-plan.js'
import {trailClear} from '../src/city/trails.js'
import {districtArt} from '../src/city/district-art.js'
import {dawnDial,paintAsterionCourt} from '../src/city/asterion-court.js'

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
  for(const {x,z,w,d} of obstacles)
    assert.ok(x1+2<x-w/2||x0-2>x+w/2||z1+2<z-d/2||z0-2>z+d/2,'clear of static solids')
  for(const {x,z,w,d,radius=Math.max(w,d)} of sites)
    assert.ok(x1+2<x-radius||x0-2>x+radius||z1+2<z-radius||z0-2>z+radius,'clear of interactive props')
  for(const gate of gates.filter(g=>g.event==='drift'))
    assert.ok(x1+2<gate.x-gate.width||z1+2<gate.z||z0-2>gate.z,'clear of challenge gates')
})
