import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,ramps,street} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {glasslineBlockedCrossings,glasslineBypass,glasslineRoadGaps} from '../src/city/glassline-roads.js'
import {sites} from '../src/city/street-plan.js'

const margin=1.3
const pathProps=sites.filter(p=>p.x+(p.radius??p.w)>310&&p.x-(p.radius??p.w)<770&&
  p.z+(p.radius??p.d)>-15&&p.z-(p.radius??p.d)<140)
const clear=(x,z)=>{
  const y=elevation(x,z)
  assert.ok(street(x,z)<9,`leaves paved road at (${x}, ${z})`)
  assert.equal(insideSolid(x,y+.7,z,margin),false,`solid on bypass at (${x}, ${z})`)
  assert.ok(!pathProps.some(p=>Math.abs(p.x-x)<(p.radius??p.w)+margin&&Math.abs(p.z-z)<(p.radius??p.d)+margin),
    `street prop on bypass at (${x}, ${z})`)
  assert.ok(!ramps.some(r=>{
    const d=(r.dir??1)*(z-r.z)
    return Math.abs(x-r.x)<r.w/2+margin&&d>=-margin&&d<=r.d+margin
  }),`stunt ramp on bypass at (${x}, ${z})`)
}

test('Glassline ground crossings reflect the actual Skyglass and Roof Runner solids',()=>{
  assert.deepEqual(glasslineBlockedCrossings,[
    {z:0,fromX:459,toX:501},
    {z:0,fromX:582,toX:618},
    {z:-120,fromX:582.5,toX:617.5},
    {z:-240,fromX:580.5,toX:619.5}
  ])
  for(const {axis,road,start,end} of glasslineRoadGaps){
    for(const along of [start+.5,(start+end)*.5,end-.5]){
      const [x,z]=axis==='x'?[along,road]:[road,along]
      assert.equal(insideSolid(x,elevation(x,z)+.7,z),true,`map falsely closes (${x}, ${z})`)
    }
  }
  // Don't erase local storefront access between the two separate breaks.
  for(const x of [430,537,664])clear(x,0)
})

test('south bypass has two open directions, four open turns and no ramp exposure',()=>{
  const {blockedZ,westX,eastX,points,junctions}=glasslineBypass
  const route=[[westX-30,blockedZ],...points,[eastX+30,blockedZ]]
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[X,Z]=route[i],length=Math.hypot(X-x,Z-z)
    const dx=(X-x)/length,dz=(Z-z)/length
    for(let d=0;d<=length;d++)for(let lane=-5;lane<=5;lane++)
      clear(x+d*dx+lane*dz,z+d*dz+lane*dx)
  }
  for(const [x,z] of points)for(let dx=-7;dx<=7;dx++)for(let dz=-7;dz<=7;dz++)clear(x+dx,z+dz)
  for(const {heading,turn} of junctions){
    assert.ok(Math.cos(heading+Math.PI*.5*turn)<-.99,'both directions should turn south')
  }
})
