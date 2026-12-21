import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation} from '../src/city/atlas.js'
import {insideSolid,obstacles} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {gallery} from '../src/city/keep.js'
import {boomLength} from '../src/city/walls.js'

const shell=gallery(),verts=shell.attributes.position,finish=shell.attributes.panel
// Work from the actual Three geometry, not runtime collision dimensions.
function meshRadius(side,y,axis){
  const slices=[1,4.61].map(height=>{
    const coords=[]
    const center=side*10.94
    for(let i=0;i<verts.count;i++){
      const x=verts.getX(i)-center,z=verts.getZ(i)
      if(finish.getZ(i)===2&&Math.abs(verts.getY(i)-height)<.00001&&Math.abs(x)<.8&&Math.abs(z)<.7)
        coords.push(axis==='x'?x:z)
    }
    assert(coords.length>3,'gold shaft emits a hexagonal ring')
    return Math.max(...coords)
  })
  return slices[0]+(slices[1]-slices[0])*Math.max(0,Math.min(1,(y-1)/3.61))
}
function parked(x,z,azimuth){
  const run=new City(1,0,'sport')
  assert(run.travel('keep',0,{x,z,azimuth,altitude:elevation(x,z)}))
  return run
}

for(const side of [-1,1]){
  const x=480+side*10.94,z=304
  test(`Drowned Court ${side}: stock bumper stops at bronze gallery shaft before the wall`,()=>{
    const run=parked(480+side*2,z,side*Math.PI/2),p=run.player,w=run.warps
    for(let i=0;i<1200&&!run.hits;i++)run.step(1/120,{throttle:1})
    assert.equal(run.hits,1)
    assert.equal(run.warps,w)
    const nose=p.x+side*2.38,paint=x-side*meshRadius(side,1,'x')
    assert(Math.abs(nose-paint)<.07,`bumper ${nose}, painted brass ${paint}`)
    assert(insideSolid(x,1.14,z),'shaft volume is physical')
    const radius=meshRadius(side,1.8-.28,'x')
    const arm=boomLength({x:480+side*7.5,z},-side,0,1.8,0,6)
    assert(Math.abs(arm-(10.94-7.5-radius-.37/Math.cos(Math.PI/6)))<.03,`camera arm ${arm} stops before the brass`)
    assert(!insideSolid(x,.9,z),'air beneath the suspended shaft is not a solid')
    assert(!floorAt(x,z,4.68).structure,'lamp does not create an invisible parking deck')
  })
  test(`Drowned Court ${side}: the same shaft cannot be driven through along the gallery`,()=>{
    const run=parked(x,z+11,0),p=run.player
    for(let i=0;i<1200&&!run.hits&&p.z>=z-4;i++)run.step(1/120,{throttle:1})
    assert.equal(run.hits,1)
    assert(Math.abs(p.z-2.38-(z+meshRadius(side,1,'z')))<.08)
  })
}

test('all 16 exposed brass shafts share the mesh profile without blocking the main Drowned Court lane',()=>{
  const shafts=obstacles.filter(s=>s.galleryLamp)
  assert.equal(shafts.length,16)
  for(const z of [272,288,304,320,336,352,368,384])for(const side of [-1,1]){
    const b=shafts.find(s=>s.x===480+side*10.94&&s.z===z)
    assert(b)
    assert(Math.abs(b.w*.5-meshRadius(side,1,'x'))<.00001)
    assert(Math.abs(b.d*.5-meshRadius(side,1,'z'))<.00001)
    assert(!insideSolid(480,1.12,z,3))
  }
  const run=parked(480,401,0),p=run.player
  for(let i=0;i<2400&&p.z>=260;i++)run.step(1/120,{throttle:1})
  assert(p.z<260&&Math.abs(p.x-480)<.1)
  assert.equal(run.hits,0)
})
