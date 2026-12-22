import assert from 'node:assert/strict'
import test from 'node:test'
import {Box3,PerspectiveCamera,Ray,Vector3} from 'three'
import {TileWriter} from '../src/city/blocks-view.js'
import {chunkIndex,chunks,obstacles} from '../src/city/blocks.js'
import {curbHeight} from '../src/city/curbs.js'
import {sites} from '../src/city/street-plan.js'
import {parked,parkedLength,parkedWidth} from '../src/city/parked.js'
import {elevation,street} from '../src/city/atlas.js'
import {paintWindglassStation} from '../src/city/biome-windglass.js'

const tile=chunks[chunkIndex(900,-1020)]
function geometry(){
  const m=new TileWriter()
  m.brush=()=>assert.fail('Station does not alter the light atlas')
  m.glow=()=>assert.fail('Station adds no light cards')
  assert(paintWindglassStation(m,tile))
  return m.finish()
}
const extent=(x,y,z,w,h,d)=>new Box3(new Vector3(x-w,y,z-d),new Vector3(x+w,y+h,z+d))
const fixtures=sites.filter(({x,z})=>Math.abs(x-871)<55&&Math.abs(z+978)<90).map(o=>{
  const w=Math.abs(o.cs)*o.w+Math.abs(o.sn)*o.d,d=Math.abs(o.sn)*o.w+Math.abs(o.cs)*o.d
  return extent(o.x,o.y,o.z,w,o.h,d)
})
const solids=obstacles.filter(({x,z,districtFixture})=>districtFixture!=='wind-station'&&Math.abs(x-871)<90&&Math.abs(z+978)<90)
  .map(o=>extent(o.x,o.y,o.z,o.w*.5,o.h,o.d*.5))
const cars=parked.filter(({x,z})=>Math.abs(x-871)<55&&Math.abs(z+978)<90)
  .map(o=>extent(o.x,o.y,o.z,Math.hypot(parkedWidth,parkedLength),2,Math.hypot(parkedWidth,parkedLength)))

test('The existing old-flank tile alone gets one matte station below 100 triangles',()=>{
  for(const c of chunks)if(c!==tile)assert(!paintWindglassStation({},c))
  const g=geometry(),pos=g.attributes.position
  try{
    assert(g.index.count>=60&&g.index.count<300)
    const station=new Box3().setFromBufferAttribute(pos),min=station.min,max=station.max
    assert(min.x>=874&&max.x<=885.25&&min.z>-980.26&&max.z<-976.8)
    assert(min.y<elevation(min.x,min.z)&&max.y-elevation(max.x,max.z)<3.7)
    for(const box of [...fixtures,...solids,...cars])assert(!station.clone().expandByScalar(.25).intersectsBox(box))
    const rails=sites.filter(o=>o.kind==='railing'&&Math.abs(o.z+974.1)<.01&&o.x>865&&o.x<886)
    assert.equal(rails.length,3,'Original railing protects the full front lot')
    assert(max.z<=rails[0].z-2.5)
    assert(min.x>=Math.min(...rails.map(o=>o.x-o.w))&&max.x<=Math.max(...rails.map(o=>o.x+o.w)))
    for(let i=0;i<g.index.count;i++){
      const n=g.index.getX(i)
      assert.equal(g.attributes.tint.getW(n),0,'Existing matte shader route only')
      assert(street(pos.getX(n),pos.getZ(n))>=17)
      assert.equal(curbHeight(pos.getX(n),pos.getZ(n)),0)
    }
  }finally{g.dispose()}
})

test('Upper slats stay in frame from the native northbound Chase landmarks',()=>{
  const g=geometry(),pos=g.attributes.position
  try{
    const left=new Box3().setFromBufferAttribute(pos).min.x
    const triangles=[],sample=new Vector3(),occluders=[...fixtures,...solids,...cars]
    for(let i=0;i<g.index.count;i+=3){
      const vertices=[0,1,2].map(j=>new Vector3().fromBufferAttribute(pos,g.index.getX(i+j)))
      if(Math.max(...vertices.map(v=>v.y))<1.9)continue
      const wing=(vertices.reduce((s,v)=>s+v.x,0)/3-left)>5.3?1:0
      triangles.push({vertices,wing})
    }
    for(const [x,z] of [[846,-921],[843,-946],[839,-934]]){
      const camera=new PerspectiveCamera(53,896/414,.23,915)
      camera.position.set(x,2.32,z+6.14)
      camera.lookAt(x,.91,z-5)
      camera.updateMatrixWorld(true)
      const ray=new Ray(camera.position),pixels=[],observed=[0,0],total=[0,0]
      for(const {vertices:[a,b,c],wing} of triangles){
        for(const [u,v] of [[.25,.25],[.5,.25],[.25,.5],[1/3,1/3]]){
          const q=a.clone().addScaledVector(b.clone().sub(a),u).addScaledVector(c.clone().sub(a),v)
          const dist=q.distanceTo(camera.position),point=q.clone().project(camera)
          total[wing]++
          ray.direction.copy(q).sub(camera.position).normalize()
          if(Math.abs(point.x)>=1||Math.abs(point.y)>=1||point.z<=-1||point.z>=1||
            occluders.some(o=>ray.intersectBox(o,sample)&&sample.distanceTo(camera.position)<dist-.22))continue
          observed[wing]++
          pixels.push([(point.x+1)*448,(1-point.y)*207])
        }
      }
      assert(observed.every((n,i)=>n/total[i]>=.65),'Both wings must read around existing fixtures at '+x+','+z)
      const widths=pixels.map(a=>a[0]),heights=pixels.map(a=>a[1])
      assert(Math.max(...widths)-Math.min(...widths)>=50,'At least 50 px wide')
      assert(Math.max(...heights)-Math.min(...heights)>=12,'At least 12 px of exposed upper slats')
    }
  }finally{g.dispose()}
})
