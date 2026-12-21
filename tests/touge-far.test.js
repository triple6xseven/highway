import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {buildFarPass,farPassLimit,makeFarPass} from '../src/touge-far.js'
import {mountainSampler,tougeLength} from '../src/touge-track.js'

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
