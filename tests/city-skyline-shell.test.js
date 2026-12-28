import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Frustum,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {distantCity} from '../src/city/blocks-view.js'
import {obstacles} from '../src/city/blocks.js'
import {size,wrap} from '../src/city/grid.js'

const boxes=obstacles.filter(b=>b.top>=5&&!['keep','portal','sceneProp'].includes(b.kind))
const matrix=new Matrix4()
const rows=boxes.map(b=>new Float32Array(matrix.makeScale(b.w*.997,b.h*.998,b.d*.997)
  .setPosition(b.x,b.y+b.h*.5,b.z).elements))
const full={intersectsBox:()=>true}
const scene=new Scene(),u={reach:{value:400},horizonRange:{value:680}},draw=distantCity(scene,u),mesh=scene.children[0]

// Independent, previous broad phase; only the outer-distance rejection is new.
function original(eye,frustum){
  const box=new Box3(),result=[],pitch=60,cx=pitch*Math.round(eye.x/pitch),cz=pitch*Math.round(eye.z/pitch)
  for(const [id,b] of boxes.entries()){
    const rx=b.w/2,rz=b.d/2
    if(Math.hypot(wrap(cx-b.x),wrap(cz-b.z))>Math.ceil(u.horizonRange.value/40)*40+pitch/Math.sqrt(2)+Math.hypot(rx,rz))continue
    const dx=wrap(b.x-eye.x),dz=wrap(b.z-eye.z),x=eye.x+dx,z=eye.z+dz
    box.min.set(x-rx,b.y,z-rz);box.max.set(x+rx,b.y+b.h,z+rz)
    if(!frustum.intersectsBox(box))continue
    if(Math.hypot(Math.abs(dx)+rx,Math.max(eye.y-b.y,b.y+b.h-eye.y),Math.abs(dz)+rz)<u.reach.value*.55-.05)continue
    result.push(id)
  }
  return result
}
function isRow(i,id){return i<mesh.count&&rows[id].every((v,k)=>v===mesh.instanceMatrix.array[16*i+k])}

test('Orrery skyline and wrapped camera cuts only retire whole boxes outside the shader horizon',()=>{
  const f=new Frustum(),c=new PerspectiveCamera(82,3014/1393,.12,3800),e=c.position
  let removed=0,previous=0,orreryRemoved=0,retainedFade=0
  for(let i=0;i<600;i++){
    u.horizonRange.value=i<300?680:i%11===0?643:680-i%37
    const x=i<300?840+i*.25:900*Math.sin(i*.012),z=i<300?780+Math.sin(i*.02)*85:800*Math.cos(i*.021)
    e.set(x+(i>=300?(i%3-1)*size:0),3+i%11*1.3,z+(i>=300?(i%5-2)*size:0))
    c.lookAt(e.x+Math.sin(i*.063)*100,e.y-6,e.z+Math.cos(i*.063)*100);c.updateMatrixWorld()
    f.setFromProjectionMatrix(matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
    const before=original(e,f);previous+=before.length;draw(e,f)
    let next=0
    for(const id of before){
      const b=boxes[id],x=e.x+wrap(b.x-e.x),z=e.z+wrap(b.z-e.z)
      // Float32 endpoints of the actual submitted box enclose every point on
      // the rasterised faces. The 3D oracle is intentionally not the 2D cull.
      const sx=rows[id][0]/2,sy=rows[id][5]/2,sz=rows[id][10]/2,cy=rows[id][13]
      const actual=new Box3(new Vector3(x-sx,cy-sy,z-sz),new Vector3(x+sx,cy+sy,z+sz))
      const distance=actual.distanceToPoint(e)
      if(isRow(next,id)){next++;if(distance>.9*u.horizonRange.value&&distance<u.horizonRange.value)retainedFade++;continue}
      assert(distance>u.horizonRange.value,`visible skyline box ${id} at ${distance}`)
      removed++;if(i<300)orreryRemoved++
    }
    assert.equal(next,mesh.count,'unchanged order and exact surviving affine rows')
  }
  assert.ok(removed>previous*.06&&orreryRemoved>2000&&retainedFade>0)
  console.log({previous,removed,orreryRemoved,retainedFade})
})

test('a box with a centre past the horizon stays through the actual edge and conservative guard',()=>{
  const id=boxes.findIndex(b=>b.w>15&&b.x>0&&b.x<500),b=boxes[id],e=new Vector3()
  assert.ok(id>=0)
  for(const [edge,expected] of [[679,true],[680,true],[680.04,true],[680.06,false],[681,false]]){
    u.horizonRange.value=680
    e.set(b.x+b.w/2+edge,b.y+b.h/2,b.z-size)
    draw(e,full)
    assert.equal(Array.from({length:mesh.count},(_,i)=>isRow(i,id)).some(Boolean),expected,`edge ${edge}`)
  }
})
