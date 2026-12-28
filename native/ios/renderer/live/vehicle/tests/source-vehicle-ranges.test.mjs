import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {makeCar} from '../../../../../../src/cars.js'

const baseFile=new URL('../../../assets/ZxcMobile.json',import.meta.url)
const sideFile=new URL('../../../assets/materials/ZxcMobile.materials.json',import.meta.url)
const baseBytes=await readFile(baseFile),sideBytes=await readFile(sideFile)
const base=JSON.parse(baseBytes),side=JSON.parse(sideBytes)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')

test('pinned source hierarchy, immutable index prefix, contiguous wheel range and restored optical groups',()=>{
  assert.equal(sha(baseBytes),'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca')
  assert.equal(sha(sideBytes),'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd')
  assert.equal(side.baseAsset.sha256,sha(baseBytes))
  assert.equal(side.baseAsset.opaqueIndexCount,56796)
  const [body,...wheels]=side.opaque.parts
  assert.deepEqual(body,{name:'body',firstVertex:0,vertexCount:19024,firstIndex:0,indexCount:45948})
  assert.equal(wheels[0].firstIndex,45948)
  assert.equal(wheels.reduce((n,w)=>n+w.indexCount,0),10848)
  assert.equal(wheels[3].firstIndex+wheels[3].indexCount,56796)
  for(const p of side.opaque.parts)for(const i of base.indices.slice(p.firstIndex,p.firstIndex+p.indexCount))
    assert(i>=p.firstVertex&&i<p.firstVertex+p.vertexCount)
  assert.deepEqual(side.optical.groups.map(({kind,indexCount})=>[kind,indexCount]),[[1,2736],[2,1656]])
  assert.equal(side.optical.indices.length,4392)
  assert.equal(wheels[0].firstIndex*4,183792)
  assert.equal(side.opaque.attributes.length*48+56796*4+side.optical.attributes.length*48+4392*4,1415328)
})

test('actual Three body/optics spring hierarchy matches split source ranges; unified neutral pose matches exactly',()=>{
  const car=makeCar(0xc2cbd8,'hero',31,{},true)
  try {
    car.userData.customize(0xc2cbd8,false,0xffffff)
    const meshes=[],optical=[]
    car.traverse(o=>{if(o.geometry?.attributes.finish)meshes.push(o);if(o.geometry?.attributes.glazing)optical.push(o)})
    assert.equal(meshes.length,2);assert.equal(optical.length,1)
    const [body,tyres]=meshes,glass=optical[0]
    assert.equal(body.parent,car.children[0]);assert.equal(glass.parent,body)
    assert.equal(tyres.parent,car);assert.equal(car.userData.shadow.parent,car)
    assert.equal(body.position.y,-.347);assert.equal(body.parent.position.y,.347)
    assert.equal(body.parent.rotation.order,'XYZ')
    let corners=0,maxError=0
    // Include both directions/limits and the neutral scene. These are
    // source hierarchy witnesses, NOT fabricated live binding frames.
    const poses=[[0,0,0,0],[.11,-.08,.06,.37],[-.14,.12,-.12,.8],
      [-.03,-.05,-.131,1],[.02,.08,.081,.12]]
    const compare=(sourceMatrix,local,expectedMatrix,raw)=>{
      const actual=new T.Vector3().fromBufferAttribute(raw.position,raw.index).applyMatrix4(sourceMatrix)
      const want=new T.Vector3().fromArray(local).applyMatrix4(expectedMatrix)
      const error=want.distanceTo(actual);maxError=Math.max(maxError,error)
      assert(error<2e-6,'split transform must preserve every actual source triangle corner')
      corners++
      if(!activeSprings){
        const unified=new T.Vector3().fromArray(local).applyMatrix4(car.matrixWorld)
        assert.deepEqual(want.toArray(),unified.toArray(),'neutral split and unified matrices match exactly')
      }
    }
    let activeSprings=false
    for(const [pitch,roll,travel,braking] of poses){
      activeSprings=!!(pitch||roll||travel)
      car.position.set(17.2,9.3,-31.6)
      car.rotation.set(.08,.72,-.03,'YXZ')
      car.children[0].position.y=.347+travel
      car.userData.drive(0,0,braking,roll,pitch,0)
      car.updateMatrixWorld(true)
      assert.equal(body.material.uniforms.braking.value,braking)
      // Independent explicit column formula from the existing Swift
      // GroundedSceneProjection.sprung helper, not Three's Euler builder.
      const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll)
      const up=[-sr,cp*cr,sp*cr]
      const local=new T.Matrix4().set(
        cr,up[0],0,-up[0]*.347,
        cp*sr,up[1],-sp,.347+travel-up[1]*.347,
        sp*sr,up[2],cp,-up[2]*.347,
        0,0,0,1)
      const sprung=car.matrixWorld.clone().multiply(local)
      for(const actual of [body.matrixWorld,glass.matrixWorld])
        for(let i=0;i<16;i++)assert(Math.abs(actual.elements[i]-sprung.elements[i])<1e-12)
      assert.deepEqual(tyres.matrixWorld.elements,car.matrixWorld.elements)
      if(!activeSprings)assert.deepEqual(sprung.elements,car.matrixWorld.elements)
      else assert(sprung.elements.some((x,i)=>Math.abs(x-car.matrixWorld.elements[i])>1e-8))
      const [a,b,c]=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
      const objects=[body,...Array(4).fill(tyres)]
      let cursor=0
      for(const [part,mesh] of objects.entries()){
        const g=mesh.geometry,p=g.attributes.position,f=g.attributes.finish
        const world=mesh.matrixWorld.clone()
        if(part>0){const inst=new T.Matrix4();mesh.getMatrixAt(part-1,inst);world.multiply(inst)}
        for(let n=0;n<g.index.count;n+=3){
          const tri=[0,1,2].map(j=>g.index.getX(n+j))
          if(tri.every(i=>f.getW(i)===4))continue
          a.fromBufferAttribute(p,tri[0]);b.fromBufferAttribute(p,tri[1]);c.fromBufferAttribute(p,tri[2])
          if(b.sub(a).cross(c.sub(a)).lengthSq()===0)continue
          const order=part%2?[0,2,1]:[0,1,2]
          for(const j of order)compare(world,base.vertices[base.indices[cursor++]],part===0?sprung:car.matrixWorld,
            {position:p,index:tri[j]})
        }
      }
      assert.equal(cursor,56796)
      const g=glass.geometry,tag=g.attributes.glazing
      let opt=0
      // Original windows/headlight covers are partitioned by kind in the
      // sidecar, stable triangle order within each group. Halo is omitted.
      for(const kind of [1,2])for(let n=0;n<g.index.count;n+=3){
        const tri=[0,1,2].map(j=>g.index.getX(n+j))
        if(tag.getX(tri[0])!==kind)continue
        for(const i of tri)compare(glass.matrixWorld,side.optical.attributes[side.optical.indices[opt++]],
          sprung,{position:g.attributes.position,index:i})
      }
      assert.equal(opt,4392)
    }
    assert.equal(corners,5*(56796+4392))
    console.log(`Three hierarchy source witness: ${corners} corners, max world error ${maxError} m; exact neutral split/unified.`)
  } finally { car.userData.release() }
})
