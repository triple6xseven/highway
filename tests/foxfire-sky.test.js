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
