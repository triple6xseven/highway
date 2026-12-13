import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeCar } from '../src/cars.js'
import { makeRamps } from '../src/ramps.js'

test('three distinct hero bodies, bounded mesh count and shared geometry',()=>{
  const models=[0,1,2].map(i=>makeCar(0xff3721,'hero',i))
  const body=model=>model.children[0].children[0]
  assert.equal(new Set(models.map(car=>body(car).geometry)).size,3)
  for(const [i,car] of models.entries()){
    const second=makeCar(0xff3721,'hero',i)
    assert.equal(body(car).geometry,body(second).geometry)
    assert.equal(car.userData.shadow.parent,car)
    assert.equal(car.userData.exhaust.length,i===1?2:4)
    for(const [x,y,z] of car.userData.exhaust){
      assert.ok(Math.abs(x)<.95 && y>0 && y<.3 && z>2.25)
    }
    const geometries=new Set()
    let meshes=0,triangles=0
    car.traverse(o=>{
      if(!o.isMesh)return
      meshes++
      triangles+=o.geometry.index.count/3
      if(geometries.has(o.geometry))return
      geometries.add(o.geometry)
      for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
    })
    assert.ok(meshes<=7 && triangles<13000)
    const material=body(car).material
    const {paintColor,stripe,rimColor}=material.uniforms
    const paint=paintColor.value,rim=rimColor.value,version=material.version
    for(let n=0;n<100;n++)car.userData.customize(n%2?0x12f4fe:0xdd3c2a,n%3===0,0xf6c84a)
    assert.equal(body(car).material,material)
    assert.equal(material.version,version)
    assert.equal(paintColor.value,paint)
    assert.equal(rimColor.value,rim)
    assert.equal(paint.getHex(),0x12f4fe)
    assert.equal(rim.getHex(),0xf6c84a)
    assert.equal(stripe.value,-1)
    assert.equal(body(second).material.uniforms.paintColor.value.getHex(),0xff3721)
  }
})

test('fixed and moving jump batches match the road at both ends and reuse their buffers',()=>{
  const scene=new T.Scene()
  const at=(d,x,out)=>out.set(x+d*.17,.08*d,-d)
  const update=makeRamps(scene,at)
  const race={player:{s:121},time:12,ramps:[
    {s:135,x:-1.9,length:9,height:1.15,truck:false},
    {s:164,x:1.9,length:12,height:1.15,truck:true}
  ]}
  update(race,false)
  assert.equal(scene.children.length,2)
  const buffers=scene.children.map(mesh=>mesh.instanceMatrix.array)
  for(const [i,mesh] of scene.children.entries()){
    assert.equal(mesh.count,1)
    const ramp=race.ramps[i]
    const transform=new T.Matrix4()
    mesh.getMatrixAt(0,transform)
    for(const z of [0,ramp.length]){
      const foot=new T.Vector3(0,z===0?ramp.height:0,z).applyMatrix4(transform)
      const ref=at(ramp.s-race.player.s-z,ramp.x,new T.Vector3())
      if(!z)ref.y+=ramp.height
      assert.ok(foot.distanceTo(ref)<.00001)
    }
  }
  for(let i=0;i<80;i++)update(race,false)
  update(race,true)
  for(const [i,mesh] of scene.children.entries()){
    assert.equal(mesh.instanceMatrix.array,buffers[i])
    assert.equal(mesh.visible,false)
  }
})
