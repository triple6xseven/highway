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

test('square atlas stamps preserve rounded texels for overlap, channels and world seams',()=>{
  const u={},bake=bakeStreetLight(u)
  let step
  do step=bake.next();while(!step.done)
  const brush=step.value,texture=u.cityInk.value
  const {width:n,data}=texture.image,pitch=n/size,mask=n-1
  const expected=data.slice()
  // Direct 2D reference, including the fallback path for circular and
  // nonpositive parameters. Wide stamps also exceed the initial scratch.
  const seam=-half+.2
  const stamps=[
    [half-2.1,-half+2.7,99,13,0,.92,4],
    [-half+1.4,half-5.3,17,92,1,.62,2],
    [half-7.5,-half+6.6,32,14,0,.55,4],
    [3.1,-5.7,.1,.4,2,1.3,3.8],
    [3.1,-5.7,8.2,7.9,2,.61,1],
    [seam,seam,9,3,3,.8,.39],
    [seam,seam,9,3,3,.8,-.4],
    [seam,seam,9,3,3,-.25,4],
    [half-4.1,half-2.6,70,19,3,0,4],
    [half+.1,half-1.6,70,19,3,.72,2]
  ]
  for(const stamp of stamps){
    brush(...stamp)
    const [x,z,w,d,k,amount,falloff]=stamp,u=pitch*(x+half)-.5,v=pitch*(z+half)-.5
    const width=Math.max(1,w*pitch),height=Math.max(1,d*pitch)
    for(let i=Math.floor(v-height);i<=v+height;i++)for(let j=Math.floor(u-width);j<=Math.ceil(u+width);j++){
      const dx=(u-j)/width,dz=(v-i)/height
      const a=falloff===1?1-dx*dx-dz*dz:(1-Math.max(Math.abs(dx),Math.abs(dz)))*falloff
      if(a<=0)continue
      const at=(((i&mask)*n+(j&mask))<<2)+k
      expected[at]=Math.max(expected[at],Math.min(255,Math.round(255*amount*Math.min(1,a))))
    }
  }
  try{assert.deepEqual(data,expected)}finally{texture.dispose()}
})
