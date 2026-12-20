import test from 'node:test'
import assert from 'node:assert/strict'
import {bakeStreetLight} from '../src/city/ink.js'
import {size,half} from '../src/city/grid.js'
import {obstacles} from '../src/city/blocks.js'

function atlas(){
  const u={}
  for(const _ of bakeStreetLight(u)){ /* exhaust the incremental bake */ }
  const {width:n,data}=u.cityInk.value.image
  return (x,z)=>{
    const row=(Math.floor((z+half)*n/size)&(n-1))*n
    const col=Math.floor((x+half)*n/size)&(n-1)
    return data[(row+col)*4]/255
  }
}

test('Glassline tower occlusion hugs its base and fades downstream',()=>{
  const read=atlas()
  const b=obstacles.find(b=>b.kind==='tower'&&Math.abs(b.x-684)<3&&Math.abs(b.z-206)<3)
  assert.ok(b,'Tower fixture is part of the Glassline streetscape')
  const near=read(b.x+.9,b.z+b.d/2+2)
  const middle=read(b.x+7.2,b.z+b.d/2+16)
  const far=read(b.x+12.6,b.z+b.d/2+28)
  const outside=read(b.x+18,b.z+b.d/2+40)
  const upwind=read(b.x-7.2,b.z-b.d/2-16)
  assert.ok(near>.7&&near>middle&&middle>far&&far>outside)
  assert.ok(middle>upwind+.3,'Shadow should not appear symmetrically across both approaches')
})

test('the tower penumbra is painted into texels on both sides of the world seam',()=>{
  const read=atlas()
  // The mapped Signal East seam tower casts to the last and first atlas
  // columns. Repeat-wrapped sampling then bilinearly interpolates those.
  const inside=read(1079.9,-997),outside=read(-1079.9,-997)
  assert.ok(inside>0&&outside>0&&Math.abs(inside-outside)<.05)
})
