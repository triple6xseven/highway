import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from 'three'
import {passSky} from '../src/touge-sky.js'
import {selectPass} from '../src/touge-track.js'

test('Foxfire separates the three ridge depths without extra draws or leaked route tint',()=>{
  const root=new Group(),view=new PerspectiveCamera(70,16/9,.1,600)
  const update=passSky(root,{rough:{value:null},clock:{value:0}})
  const [sky,...ridges]=root.children
  const objects=root.children.slice(),geometry=objects.map(o=>o.geometry)
  const tints=()=>ridges.map(r=>r.material.color.toArray())
  const draw=route=>{selectPass(route);update(view,0,320,view)}
  try{
    draw(1)
    const saffron=tints()
    draw(2)
    assert.equal(sky.material.uniforms.route.value,2)
    assert.equal(ridges.length,3)
    assert.ok(tints().every((rgb,i,a)=>i===0||rgb[1]<a[i-1][1]))
    assert.ok(tints()[0][1]>tints()[0][0] && tints()[2][0]>tints()[2][1])
    draw(0)
    assert.deepEqual(tints(),Array(3).fill([1,1,1]))
    draw(1)
    assert.deepEqual(tints(),saffron)
    assert.equal(root.children.length,objects.length)
    root.children.forEach((o,i)=>{
      assert.equal(o,objects[i])
      assert.equal(o.geometry,geometry[i])
    })
  }finally{selectPass(0)}
})

test('the three mountain backdrops share one complete, seam-safe element buffer',()=>{
  const root=new Group()
  passSky(root,{rough:{value:null},clock:{value:0}})
  const layers=root.children.slice(1)
  assert.equal(layers.length,3)
  const index=layers[0].geometry.index,n=288*24
  assert.equal(index.count,2*n)
  for(const layer of layers){
    assert.equal(layer.geometry.index,index)
    assert.deepEqual(layer.geometry.drawRange,{start:0,count:n})
  }
  assert.deepEqual(index.array.subarray(0,n),index.array.subarray(n))
  assert.deepEqual([...index.array.subarray(0,6)],[0,5,1,1,5,6])
  assert.deepEqual([...index.array.subarray(n-6,n)],[1438,1443,1439,1439,1443,1444])
})

test('moving one view keeps its route palette, but a switch recolors only that view',t=>{
  const roots=[new Group(),new Group()],view=new PerspectiveCamera(65,1.9,.1,600)
  const draws=roots.map(r=>passSky(r,{rough:{value:null},clock:{value:0}}))
  const low=root=>root.children[0].material.uniforms.low.value
  const mixes=roots.map(r=>t.mock.method(low(r),'setHex'))
  for(let frame=0;frame<32;frame++){
    view.rotation.y=frame*.047
    for(const [seat,draw] of draws.entries())draw(view,seat*Math.PI,frame*12,view,seat?9:8)
  }
  assert.deepEqual(mixes.map(m=>m.mock.callCount()),[1,1],'fixed route colors do not need per-frame conversion')
  assert.notEqual(roots[1].children[3].position.x,0,'regular camera parallax must remain live')
  assert.deepEqual(roots.map(r=>r.children[1].scale.y),[.13,1.26])
  draws[0](view,0,320,view,10)
  assert.deepEqual(mixes.map(m=>m.mock.callCount()),[2,1])
  assert.deepEqual(roots.map(r=>r.children[1].scale.y),[.59,1.26])
  draws[0](view,0,320,view,8)
  assert.deepEqual(mixes.map(m=>m.mock.callCount()),[3,1])
  assert.deepEqual(roots.map(r=>r.children[1].scale.y),[.13,1.26])
})

test('late sky participates in warmup without adding to the drawable skyline siblings',()=>{
  const root=new Group(),view=new PerspectiveCamera(65,1.9,.1,600)
  const update=passSky(root,{rough:{value:null},clock:{value:0}})
  const sky=root.children[0],classic=sky.material
  const [warm]=sky.children
  assert.equal(root.children.length,4)
  assert.equal(warm.visible,false)
  assert.equal(warm.geometry,sky.geometry)
  update(view,0,320,view,10)
  assert.equal(sky.material,warm.material)
  update(view,0,320,view,3)
  assert.equal(sky.material,classic)
})
