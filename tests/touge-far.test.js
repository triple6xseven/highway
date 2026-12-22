import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,ColorManagement,Group,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {buildFarPass,farPassLimit,makeFarPass} from '../src/touge-far.js'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'
import {makeTouge} from '../src/touge-scenery.js'

const bytes=g=>g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
test('each authored distant pass is a bounded indexed batch with consistent lap anchors',()=>{
  const totals=new Set()
  for(let route=0;route<14;route++){
    const geometry=buildFarPass(route,mountainSampler(route))
    if(route<8){assert.equal(geometry,null);continue}
    const {index,attributes:{position,color,farAnchor}}=geometry
    assert(index.count/3<=farPassLimit&&index.count/3>200)
    assert(bytes(geometry)<=38*1024,'Far valley adds only these three vertex buffers and one index buffer')
    assert.equal(position.count,color.count)
    assert.equal(position.count,farAnchor.count)
    for(const attribute of [position,color,farAnchor])assert(attribute.array.every(Number.isFinite))
    let wet=0
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
      for(const getter of ['getX','getY','getZ','getW']){
        assert.equal(farAnchor[getter](a),farAnchor[getter](b))
        assert.equal(farAnchor[getter](a),farAnchor[getter](c),'One shape cannot split into two lap copies')
      }
      if(farAnchor.getW(a)){
        wet++
        for(const v of [a,b,c])assert.equal(position.getY(v),Math.fround(-49.14),'Offshore sheet stays below local reflections')
      }
    }
    assert.equal(wet,route===11?144:0)
    totals.add(bytes(geometry))
  }
  assert.equal(totals.size,5,'Authored routes must not re-label one terrain batch')
})

test('far valleys decode one entry per distinct paint, with no cross-bake color cache',()=>{
  const enabled=ColorManagement.enabled,setHex=Color.prototype.setHex
  try{
    for(let route=8;route<=13;route++){
      const bake=manage=>{
        const decoded=new Set()
        let calls=0
        ColorManagement.enabled=manage
        Color.prototype.setHex=function(hex,...rest){calls++;decoded.add(hex);return setHex.call(this,hex,...rest)}
        try{
          const g=buildFarPass(route,mountainSampler(route))
          assert.equal(calls,decoded.size,'Only the first vertex of each hex needs conversion')
          assert(calls>0&&calls<g.attributes.color.count/10)
          return g.attributes.color.array
        }finally{Color.prototype.setHex=setHex}
      }
      const raw=bake(false),linear=bake(true),ref=new Color()
      assert.equal(raw.length,linear.length)
      for(let i=0;i<raw.length;i+=3){
        const hex=(Math.round(raw[i]*255)<<16)|(Math.round(raw[i+1]*255)<<8)|Math.round(raw[i+2]*255)
        ref.setHex(hex)
        assert.equal(linear[i],Math.fround(ref.r))
        assert.equal(linear[i+1],Math.fround(ref.g))
        assert.equal(linear[i+2],Math.fround(ref.b))
      }
    }
  }finally{Color.prototype.setHex=setHex;ColorManagement.enabled=enabled}
})

test('far pass retains only the current route, preserves CPU data on context loss, and releases on exit',()=>{
  const parent=new Group(),layer=makeFarPass(parent),p=new Vector3(),transform=new Matrix4()
  const step=i=>layer.update(i,mountainSampler(i),transform,p,mountainSampler(i).point(tougeLength,0,new Vector3()))
  step(1)
  assert.equal(parent.children.length,0)
  step(11)
  const [first]=parent.children
  const firstGeometry=first.geometry
  let dispose=0
  firstGeometry.addEventListener('dispose',()=>dispose++)
  step(11)
  assert.deepEqual(parent.children,[first])
  layer.lost()
  assert.equal(dispose,1)
  assert.equal(first.geometry,firstGeometry)
  assert.equal(parent.children.length,1)
  step(12)
  assert.equal(dispose,2)
  const [next]=parent.children
  assert.notEqual(next,first)
  step(6)
  assert.equal(parent.children.length,0)
  step(11)
  layer.release()
  assert.equal(parent.children.length,0)
})

test('adjacent distant valleys reuse one program, while abandoned/parked swaps retain no GPU owner',()=>{
  const parent=new Group(),layer=makeFarPass(parent),p=new Vector3(),transform=new Matrix4()
  const step=i=>layer.update(i,mountainSampler(i),transform,p,mountainSampler(i).point(tougeLength,0,new Vector3()))
  step(11)
  const {geometry,material}=parent.children[0]
  let retired=0,released=0
  material.addEventListener('dispose',()=>retired++)
  geometry.addEventListener('dispose',()=>released++)
  layer.release(12) // first synced by section preparation, not by a draw
  assert.deepEqual([parent.children.length,released,retired],[0,1,0])
  step(12)
  assert.equal(parent.children[0].material,material)
  assert.notEqual(parent.children[0].geometry,geometry)
  step(13) // a direct switch without preparation has identical ownership
  assert.equal(retired,0)
  layer.release(10)
  layer.parkGPU()
  assert.deepEqual([parent.children.length,released,retired],[0,1,1])
  layer.release()
  assert.equal(retired,1)
  step(9)
  layer.release(8)
  layer.lost()
  assert.equal(retired,2)
  step(10)
  layer.release(14) // Orbital uses a different, route-owned shader
  assert.deepEqual([parent.children.length,retired],[0,3])
  step(8)
  layer.release()
  assert.deepEqual([parent.children.length,retired],[0,4])
})


test('the actual standalone scenery transfers the valley program on both immediate and prebuilt route changes',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(66,896/414,.08,520)
  const stream=makeTouge(scene,{clock:{value:0},valleyRange:{value:213},detail:{value:0}},null,9)
  const draw=i=>stream(camera,tougeCourse(1,i),120)
  const distant=()=>scene.children.find(mesh=>mesh.geometry?.attributes.farAnchor)
  try{
    camera.position.set(0,4,9)
    draw(9)
    const first=distant()
    let retired=0,released=0
    first.material.addEventListener('dispose',()=>retired++)
    first.geometry.addEventListener('dispose',()=>released++)
    stream.prepareStep(180,0,2,10)
    assert.equal(distant(),undefined,'old route geometry is gone before a prepared route can draw')
    assert.deepEqual([released,retired],[1,0])
    draw(10)
    const current=distant()
    assert.equal(current.material,first.material)
    assert.notEqual(current.geometry,first.geometry)
    draw(11)
    assert.equal(retired,0)
    draw(1)
    assert.equal(distant(),undefined)
    assert.equal(retired,1)
  }finally{stream.release()}
})
