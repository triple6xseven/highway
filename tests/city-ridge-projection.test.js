import test from 'node:test'
import assert from 'node:assert/strict'
import {clamp,elevation,wrap} from '../src/city/atlas.js'
import {approach,climbs,crest,end} from '../src/city/climbs.js'
import {mountainSampler} from '../src/touge-track.js'
import {ridgePoint,roadFloor,sampleRoad} from '../src/city/ridge-road.js'

// Whole-surface reference: project three times as before, then keep the
// final sample and the longitudinal/cross-street transition blend.
function reference(g,p,out){
  let d=p.climb
  for(let n=0;n<3;n++){
    sampleRoad(g,d,out)
    const forward=wrap(p.x-out.x)*out.fx+wrap(p.z-out.z)*out.fz
    d=clamp(d+forward,0,end)
    if(Math.abs(forward)<.002)break
  }
  p.climb=d
  sampleRoad(g,d,out)
  const dx=wrap(p.x-out.x),dz=wrap(p.z-out.z)
  out.d=d
  out.side=dz*out.fx-dx*out.fz
  if(g.branch)out.paved=g.branch.contains(d,out.side)
  out.gx=out.fx*out.grade
  out.gz=out.fz*out.grade
  out.structure=out.ramp=null
  if(d<24){
    const c=1-d/24,deck=elevation(p.x,p.z),road=out.y
    out.y+=(deck-road)*c*c
    out.gx+=c*c*(elevation(p.x+.5,p.z)-elevation(p.x-.5,p.z)-out.gx)
    out.gz+=c*c*(elevation(p.x,p.z+.5)-elevation(p.x,p.z-.5)-out.gz)-c*(deck-road)*g.dir/12
  }
  return out
}

test('horizontal projection preserves complete surface samples on legacy flat passes and seams',()=>{
  const stations=[0,1.9999,2,16,23.999999,24,24.000001,approach-1,approach,crest-1,crest,crest+12,end-1,end,
    ...Array.from({length:300},(_,i)=>(i+.57)*end/300)]
  // Banked contact has independent analytic surface qualification; retain
  // the exact legacy projection oracle on every flat route.
  for(const g of climbs.filter(g=>!mountainSampler(g.index).banked)){
    const a={},b={}
    for(const d of stations)for(const lateral of [-8,0,8]){
      const target=ridgePoint(g,d,lateral)
      for(const lead of [-2.7,0,2.7]){
        const player={ridge:g.pose,climb:d,x:wrap(target.x+lead*target.fx),z:wrap(target.z+lead*target.fz)}
        const expected={...player}
        assert.equal(roadFloor(player,a),a)
        reference(g,expected,b)
        assert.deepEqual(player,expected,g.id+' '+d+' '+lateral+' '+lead)
        assert.deepEqual(a,b,g.id+' '+d+' '+lateral+' '+lead)
      }
    }
  }
})

test('intermediate projection iterations do not write full surface properties',()=>{
  const g=climbs[2],point=ridgePoint(g,800)
  const player={ridge:g.pose,climb:799.25,x:point.x,z:point.z}
  const writes=new Map()
  const out=new Proxy({},{
    set(object,field,value){writes.set(field,(writes.get(field)??0)+1);object[field]=value;return true}
  })
  roadFloor(player,out)
  for(const field of ['x','y','z','fx','fz','grade','vertical','width'])
    assert.equal(writes.get(field),1,field+' must be written only for the final surface')
})
