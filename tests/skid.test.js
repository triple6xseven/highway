import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeSkid } from '../src/skid.js'

test('smoke and tyre tracks stay near the rear axle even kilometres down the course',()=>{
  const scene=new T.Scene()
  const update=makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
  const [tracks,smoke,sparks]=scene.children
  const p={s:8251,x:2,yaw:.55,slip:.48,v:26,impact:0}
  for(let i=0;i<60;i++){
    update(p,1/60,0,true,false,false)
    p.s+=26/60
  }
  assert(tracks.visible&&smoke.visible&&smoke.geometry.instanceCount>0)
  const pos=tracks.geometry.attributes.position
  const centre=new T.Vector3()
  for(let i=0;i<4;i++)centre.add(new T.Vector3().fromBufferAttribute(pos,i))
  centre.multiplyScalar(.25)
  assert.ok(Math.abs(centre.x-p.x+1.38*Math.sin(p.yaw))<.001)
  assert.ok(Math.abs(centre.z-1.38*Math.cos(p.yaw))<.001)
  const origin=smoke.geometry.attributes.origin
  for(let i=0;i<smoke.geometry.instanceCount;i++){
    assert.ok(Math.abs(origin.getX(i)-p.x)<5)
    assert.ok(Math.abs(origin.getZ(i))<14)
  }
  p.impact=.9
  update(p,1/60,0,true,false,false)
  assert(sparks.visible)
  update(p,1/60,0,false,false,false)
  assert(scene.children.every(mesh=>!mesh.visible))
})

// Sum the visible bounding boxes for each translucent puff. Overlaps count
// repeatedly, as they do on the GPU. Ignore opaque occlusion and clipped
// corners for a conservative fill estimate relative to an XS Max chase view.
function coverage(smoke,portrait){
  const aspect=portrait?414/896:896/414
  const h=portrait?3.84:2.74,z=portrait?8.97:7.91
  const span=(portrait?.715/aspect:1)*(.493*(1.086+.52*.08))*2
  const horizon=portrait?.428:.399
  const clamp=x=>Math.max(0,Math.min(1,x))
  const origin=smoke.geometry.attributes.origin
  let total=0
  for(let i=0;i<smoke.geometry.instanceCount;i++){
    const depth=z-origin.getZ(i)
    if(depth<=.1)continue
    const width=span*depth*aspect
    const x=.5+origin.getX(i)/width,y=horizon+(h-origin.getY(i))/(depth*span)
    const rx=1.13*origin.getW(i)/width,ry=.91*origin.getW(i)/(depth*span)
    total+=(clamp(x+rx)-clamp(x-rx))*(clamp(y+ry)-clamp(y-ry))
  }
  return total
}

function measure(eco){
  const scene=new T.Scene()
  const update=makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
  const smoke=scene.children[1]
  let max=0,frames=0,total=0,peak=0
  for(const v of [10,16,22,28,34,40]){
    const p={s:7900,x:0,yaw:.55,slip:.52,v,impact:0}
    for(let i=0;i<240;i++){
      update(p,1/60,0,true,eco,false)
      p.s+=v/60
      if(i<60)continue
      max=Math.max(max,smoke.geometry.instanceCount)
      for(const portrait of [false,true]){
        const area=coverage(smoke,portrait)
        total+=area
        peak=Math.max(peak,area)
        frames++
      }
    }
  }
  return {max,mean:total/frames,peak}
}

test('a sustained handbrake slide respects the Eco smoke fill budget',t=>{
  const normal=measure(false),eco=measure(true)
  t.diagnostic(JSON.stringify({normal,eco}))
  assert.equal(normal.max,60)
  assert(eco.max>0&&eco.max<=6)
  assert(eco.mean<.22&&eco.peak<.45)
  assert(eco.mean<normal.mean*.1)
})

test('budget changes preserve tyre history and reuse the same smoke buffers',()=>{
  const scene=new T.Scene()
  const update=makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
  const [tracks,smoke]=scene.children
  const p={s:80,x:0,yaw:.55,slip:.52,v:22,impact:0}
  const {origin,params}=smoke.geometry.attributes
  for(let i=0;i<300;i++){
    const eco=i%2===0
    p.s+=p.v/60
    update(p,1/60,.5,true,eco,true)
    if(i<60)continue
    assert.equal(smoke.geometry.attributes.origin,origin)
    assert.equal(smoke.geometry.attributes.params,params)
    assert.equal(tracks.geometry.drawRange.count,52*12)
    assert(smoke.visible)
    assert(eco?smoke.geometry.instanceCount<=6:smoke.geometry.instanceCount>=56)
  }
})
