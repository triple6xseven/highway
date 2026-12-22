import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,insideSolid,solidsAt} from '../src/city/blocks.js'
import {districtArt} from '../src/city/district-art.js'
import {paintWindglassStation} from '../src/city/biome-windglass.js'
import {City,floorAt} from '../src/city/drive.js'
import {sites} from '../src/city/street-plan.js'

const dimensions=b=>[b.x,b.y,b.z,b.w,b.h,b.d]
const capture=()=>({boxes:[],box(...args){this.boxes.push(args)},quad(){},glow(){},brush(){}})
function run(x,z,azimuth,range){
  const game=new City(1,0,'sport')
  assert(game.travel('solar-court',0,{x,z,azimuth,altitude:elevation(x,z)}))
  const s=Math.sin(azimuth),c=Math.cos(azimuth),p=game.player
  Object.assign(p,{mx:6*s,mz:-6*c,v:6});Object.assign(p.dynamics,{frontWheel:6,rearWheel:6,longitudinal:6})
  for(let i=0;i<800&&!game.hits&&(p.x-x)*s-(p.z-z)*c<range;i++)game.step(1/120,{throttle:.4})
  return game
}
test('reef entrance stones and wind-station fixtures occupy their actual painted boxes only',()=>{
  let found=0
  for(const [x,z,id,paint,count] of [[0,-290,'reef-lock',districtArt,6],[0,774,'reef-lock',districtArt,6],
    [900,-1020,'wind-station',paintWindglassStation,5]]){
    const c=chunks[chunkIndex(x,z)],m=capture()
    paint(m,c)
    // A gate may straddle a chunk boundary: query every painted centre.
    const parts=m.boxes.filter(([a,b,d,w,h,l])=>solidsAt(a,d).some(o=>o.districtFixture===id&&
      dimensions(o).every((v,i)=>v===[a,b,d,w,h,l][i])))
    assert.equal(parts.length,count,id)
    for(const [X,Y,Z,w,h,d] of parts){
      assert(insideSolid(X,Y+h*.5,Z))
      assert(street(X,Z)-w/2>10.65,'ground support outside asphalt')
      for(const q of sites){
        // Enclose a rotated movable's footprint in a circle. Neither new
        // gate overlaps scenery with an existing break/replay identity.
        const dx=Math.max(0,Math.abs(X-q.x)-w/2),dz=Math.max(0,Math.abs(Z-q.z)-d/2)
        assert(Math.hypot(dx,dz)>Math.hypot(q.w,q.d??q.w),'overlap with '+q.id)
      }
    }
    found+=parts.length
  }
  assert.equal(found,17)
  const slab=chunks[chunkIndex(900,-1020)].windStation.slab
  assert.equal(floorAt(slab.x-2,slab.z,1).y,slab.y+slab.h,'a car landing on the slab finds the surface')
  assert(!insideSolid(slab.x-2,slab.y+1,slab.z),'no full-height wall across the plinth')
  assert(!insideSolid(0,1.3,-290),'open centre')
})
test('real City drives stop at all four gate feet and pass through both gates in both directions',()=>{
  for(const [z,span] of [[-290,12.7],[774,18.45]]){
    for(const x of [-span,span]){
      const g=run(x,z+7,0,14)
      assert.equal(g.hits,1);assert.equal(g.streets.total,0)
      assert(Math.abs(g.player.z-(z+4.7/2+2.38))<.035,'bumper stops at painted stone')
    }
    for(const x of [-7,0,7])for(const dir of [-1,1]){
      const g=run(x,z+dir*7,dir===1?0:Math.PI,14)
      assert.equal(g.hits,0);assert.equal(g.streets.total,0);assert((z-g.player.z)*dir>=7)
    }
  }
})
test('wind survey station stops the body at each end of its plinth, not the tower behind it',()=>{
  const x=879.8822781374911,z=-978.4278534274252
  for(const s of [-1,1]){
    const g=run(x+s*12,z,-s*Math.PI/2,20)
    assert.equal(g.hits,1);assert.equal(g.streets.total,0)
    assert(Math.abs((g.player.x-x)*s-(10.4/2+2.38))<.035,'real end of the slab')
  }
})
test('all three amber-capped east Basilica rails already break individually; do not wall off their sidewalk',()=>{
  for(const id of [10394,10395,10396]){
    const o=sites[id]
    assert.equal(o.kind,'railing');assert(Math.abs(o.z-374.1)<1e-8)
    const g=run(o.x,o.z-7,Math.PI,14)
    assert.deepEqual([...g.streets.active.keys()],[id])
    assert.equal(g.hits,0);assert(g.player.z>o.z+6)
  }
})
