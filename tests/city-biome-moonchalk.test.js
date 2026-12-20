import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {block,elevation,oceanDepth,street} from '../src/city/atlas.js'
import {paintMoonchalk} from '../src/city/biome-moonchalk.js'
import {City} from '../src/city/drive.js'
import {chunks,chunkIndex,insideSolid,obstacles} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {sites} from '../src/city/street-plan.js'

function art(){
  const output=[],tileWriter=new TileWriter()
  for(const tile of chunks){
    paintMoonchalk(tileWriter,tile)
    if(tileWriter.elements)output.push([tile,tileWriter.finish()])
  }
  return output
}

test('Moonchalk pans fit five old meshes without adding fixtures, colliders, or light sprites',()=>{
  const existing=[obstacles.length,sites.length],out=art()
  assert.deepEqual(out.map(([tile,g])=>[tile.x,tile.z,g.index.count/3]),[
    [660,660,100],[780,660,72],[660,780,84],[780,780,256],[660,900,72]
  ])
  let bytes=0
  for(const [tile,g] of out){
    const p=g.attributes.position
    bytes+=p.array.byteLength+g.attributes.tint.array.byteLength+g.index.array.byteLength
    const here=sites.filter(o=>Math.abs(o.x-tile.x)<block*.52&&Math.abs(o.z-tile.z)<block*.52)
    const west=tile.x===660&&tile.z<900
    if(west)assert(!g.attributes.tint.array.some((value,i)=>i%4===3&&value===7),'dry bank has no pool sheen')
    let top=0,clearance=Infinity
    // Include interior sub-samples, not just vertices. This catches a pan
    // crossing a lane, roof footprint or street prop between its rims.
    for(let i=0;i<g.index.count;i+=3){
      const ids=[0,1,2].map(j=>g.index.getX(i+j))
      const [a,b,c]=ids.map(id=>[p.getX(id),p.getY(id),p.getZ(id)])
      const edge=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])
      const steps=west?Math.ceil(Math.max(edge(a,b),edge(a,c),edge(b,c))/.25):8
      for(let u=0;u<=steps;u++)for(let v=0;v<=steps-u;v++){
        const x=a[0]+(b[0]-a[0])*u/steps+(c[0]-a[0])*v/steps
        const y=a[1]+(b[1]-a[1])*u/steps+(c[1]-a[1])*v/steps
        const z=a[2]+(b[2]-a[2])*u/steps+(c[2]-a[2])*v/steps
        if(west&&tile.z===780)assert(Math.abs(z-780)>5.4,'keep the picnic path open')
        const floor=elevation(x,z)
        top=Math.max(top,y-floor)
        clearance=Math.min(clearance,street(x,z))
        assert.equal(chunkIndex(x,z),chunkIndex(tile.x,tile.z))
        assert.equal(oceanDepth(x,z),0)
        assert(!insideSolid(x,floor+.5,z,1.3))
        const overlap=here.find(o=>Math.hypot(x-o.x,z-o.z)<=(o.radius??Math.hypot(o.w,o.d))+1)
        assert(!overlap,overlap&&['near',overlap.kind,overlap.x,overlap.z,'from',x,z].join(' '))
      }
    }
    assert(clearance>=14.5,'even the smallest pan starts behind the curb')
    assert(top>=.55&&top<=1.45,'natural shelves remain low and do not read as roadblocks')
  }
  assert(bytes<15700,'bounded static batch payload')
  assert.deepEqual([obstacles.length,sites.length],existing)
})

test('there is clean road access and the large terraces subtend a useful road view',()=>{
  const game=new City(1,28,'sport')
  assert(game.travel('astral',0,{x:720,z:940,azimuth:0}))
  for(let i=0;i<4200&&game.player.z>537;i++)game.step(1/120,{throttle:game.player.v<20?.75:0})
  assert(game.player.z<=537&&Math.abs(game.player.x-720)<.1)
  assert.equal(game.hits,0)
  const [,geometry]=art().find(([tile])=>tile.x===780&&tile.z===780),positions=geometry.attributes.position
  // Road-scale projection only; it is not a GPU/material or comfort test.
  // From north and south looking along the avenue, the chalk face and
  // centre of the primary pan are within the same chase-sized frame.
  for(const [z,direction] of [[852,-1],[704,1]]){
    const cam=new PerspectiveCamera(55,896/414,.23,915)
    cam.position.set(720,3.8,z)
    cam.lookAt(720,2.4,z+direction*70)
    cam.updateMatrixWorld()
    const projected=[]
    for(let i=0;i<positions.count;i++){
      const point=new Vector3().fromBufferAttribute(positions,i)
      if(point.z<752||point.z>799)continue
      point.project(cam)
      if(point.z>0&&point.z<1&&Math.abs(point.x)<1&&Math.abs(point.y)<1)projected.push(point)
    }
    assert(projected.length>140,'primary shelves visible from both approach directions')
    const spread=key=>Math.max(...projected.map(v=>v[key]))-Math.min(...projected.map(v=>v[key]))
    assert(spread('x')*448>100&&spread('y')*207>8,'recognizable silhouette at road scale')
  }
})
