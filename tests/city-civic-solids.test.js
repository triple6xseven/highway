import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,hairpin,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,solidsAt} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {streetscape} from '../src/city/monuments.js'
import {civicSolids,lyraShrines,canyonPiers,relayFootbridges} from '../src/city/site-solids.js'

test('existing civic piers share exact grounded boxes with collision and leave road clear',()=>{
  const geometry=new Map()
  for(const a of [...lyraShrines,...relayFootbridges]){
    // The span owns the shared tile, which can differ from a corner's tile.
    const tile=chunks[chunkIndex(a.x,a.z)]
    const boxes=[]
    streetscape({box:(...b)=>boxes.push(b),quad(){},glow(){},brush(){}},tile)
    geometry.set(a,boxes)
  }
  for(const a of [...lyraShrines,...relayFootbridges])for(const b of [...(a.bases??[]),...(a.posts??a.piers??[])]){
    assert.ok(geometry.get(a).some(([x,y,z,w,h,d])=>x===b.x&&y===b.y&&z===b.z&&w===b.w&&h===b.h&&d===b.d))
  }
  for(const b of civicSolids){
    assert.ok(solidsAt(b.x,b.z).some(s=>s.kind===b.kind&&s.x===b.x&&s.z===b.z&&s.w===b.w&&s.y===b.y))
    for(const i of [-1,0,1])for(const j of [-1,0,1])
      assert.ok(street(b.x+i*b.w/2,b.z+j*b.d/2)>10.65,'a visible support must not occupy an asphalt lane')
  }
})

function drive(x,z,azimuth,until){
  const g=new City(1),p=g.player
  assert(g.travel('lyra',0,{x,z,azimuth,altitude:elevation(x,z)}))
  for(let i=0;i<1000&&!g.hits&&!until(p);i++)g.step(1/120,{throttle:p.v<8?.5:0})
  return g
}

test('a normal drive still crosses Lyra on z=480; a deliberate run at a visible pier now stops',()=>{
  const cross=drive(-542,480,Math.PI/2,p=>p.x>-501)
  assert.equal(cross.hits,0)
  assert.ok(cross.player.x>-501)
  const pier=lyraShrines[1].bases[0]
  const targeted=drive(pier.x-8,pier.z,Math.PI/2,p=>p.x>pier.x)
  assert.ok(targeted.hits>0)
  assert.ok(targeted.player.x<pier.x-pier.w/2)
  const farther=drive(pier.x-8,pier.z+2.45,Math.PI/2,p=>p.x>pier.x+1)
  assert.equal(farther.hits,0,'no invisible wall just beyond the rendered base')
  assert.ok(farther.player.x>pier.x+1)
  assert.ok(canyonPiers.every(b=>Math.abs(b.x+480-hairpin(b.z))>12))
})
