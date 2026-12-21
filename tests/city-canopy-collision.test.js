import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation,street} from '../src/city/atlas.js'
import {insideSolid,obstacles} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {quarterArt} from '../src/city/quarters.js'
import {boomLength} from '../src/city/walls.js'

// Mesh evidence, not the physics constants: intersect both rendered varieties
// of the ground stem with a horizontal plane at the height of the bumper.
function westFace(b,y){
  let west=Infinity
  const mesh={quad(a,b,c,d,ink){
    if(ink!==0x432d4b&&ink!==0x695179)return
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]]){
      if((p[1]<=y)===(q[1]<=y))continue
      west=Math.min(west,p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]))
    }
  },box(){},glow(){}}
  assert(quarterArt(mesh,b))
  assert(Number.isFinite(west))
  return west
}

for(const serial of [396,451]){
  test(`Little Giant Wood ${serial}: the painted stem stops a stock car and its chase boom`,()=>{
    const b=obstacles[serial]
    assert.equal(b.kind,'canopy')
    const ground=elevation(b.x,b.z),paint=westFace(b,ground+.60)
    const run=new City(1,0,'sport'),p=run.player,x=b.x-20
    assert(run.travel('giant',0,{x,z:b.z,azimuth:Math.PI*.5,altitude:elevation(x,b.z)}))
    for(let i=0;i<1200&&!run.hits;i++)run.step(1/120,{throttle:1})
    assert.equal(run.hits,1)
    const bumper=p.x+2.38
    assert(Math.abs(bumper-paint)<.07,`bumper ${bumper}, visible west stem face ${paint}`)
    assert(!insideSolid(paint-.14,ground+.6,b.z))
    assert(insideSolid(paint+.14,ground+.6,b.z))
    const arm=boomLength({x:b.x-7,z:b.z},-1,0,ground+.6,0,6)
    assert(Math.abs(arm-(paint-(b.x-7)-.37))<.035,`boom stopped at ${arm}`)
    const safe=run.recoveryPoint()
    assert(safe&&street(safe.x,safe.z)<8)
    assert(run.travel('giant',0,safe))
    assert(!insideSolid(p.x,p.altitude+.7,p.z,2.5))
    if(serial===451)assert(!insideSolid(b.x-2.95,ground+.60,b.z+2.95),'the old box corner is visibly open')
    const stop=[p.x,p.z]
    for(let i=0;i<240;i++)run.step(1/120,{throttle:.65})
    assert(Math.hypot(p.x-stop[0],p.z-stop[1])>9,'a recovered car can pull away')
    assert.equal(run.hits,1)
    const over=floorAt(b.x,b.z,b.top+.03)
    assert.notEqual(over.structure,b,'open stem must not create an invisible parking deck')
  })
}

test('Little Giant Wood remains an open stock-car drive through its normal avenue',()=>{
  const run=new City(1,0,'sport'),p=run.player
  assert(run.travel('giant'))
  for(let i=0;i<2400&&p.z>=-90;i++)run.step(1/120,{throttle:1})
  assert(p.z<-90,`drove to ${p.z}`)
  assert(Math.abs(p.x-960)<.7)
  assert.equal(run.hits,0)
})
