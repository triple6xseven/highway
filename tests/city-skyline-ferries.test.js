import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {elevation,wrap,size} from '../src/city/atlas.js'
import {obstacles} from '../src/city/blocks.js'
import {facadeMaterial} from '../src/city/blocks-view.js'
import {ferryPose,ferryRoutes,makeSkylineFerries,maxVisibleFerries} from '../src/city/skyline-ferries.js'

const any={intersectsSphere:()=>true}
const staticPose=id=>ferryPose(ferryRoutes.find(r=>r.id===id),0,{})
function setup(){
  const scene=new Scene(),u={reach:{value:441.64},abyss:{value:0}}
  const material=facadeMaterial(u),update=makeSkylineFerries(scene,material)
  assert.equal(scene.children.length,1)
  const [mesh]=scene.children
  assert.equal(mesh.material,material)
  return {mesh,update,u}
}

test('ferry patrols close continuously and clear terrain and solid roofs off the road plane',()=>{
  for(const r of ferryRoutes){
    assert.deepEqual(ferryPose(r,r.period,{}),ferryPose(r,0,{}))
    const p0=ferryPose(r,r.period-.0001,{}),p1=ferryPose(r,.0001,{})
    assert(Math.hypot(p1.x-p0.x,p1.y-p0.y,p1.z-p0.z)<.003,r.id)
    // Roof sculptures can extend well outside the collision prisms.
    const roofArt=obstacles.map(b=>{
      const orbit=b.kind==='orbit',canopy=b.kind==='canopy',tower=b.kind==='tower'
      const extra=orbit?13.38:canopy?26:0
      return {x:b.x,z:b.z,kind:b.kind,dx:Math.max(extra,b.w/2)+15,dz:Math.max(extra,b.d/2)+15,
        top:b.top+(orbit?29.38:canopy?26:tower?18:.28*b.h)}
    })
    for(let i=0;i<720;i++){
      const p=ferryPose(r,r.period*i/720,{})
      const bottom=p.y-1.7
      assert(bottom>elevation(p.x,p.z)+15,r.id+' approaches road level')
      for(const b of roofArt){
        if(Math.abs(wrap(b.x-p.x))>b.dx||Math.abs(wrap(b.z-p.z))>b.dz)continue
        assert(bottom>b.top+5,r.id+' has insufficient ceiling above '+b.kind)
      }
    }
  }
})

test('service ferries fit one tiny static mesh and stay off under reduced effects, water and out of view',()=>{
  const {mesh,update,u}=setup(),p=staticPose('opal'),eye=new Vector3(p.x+100,p.y,p.z)
  const never={intersectsSphere:()=>{throw new Error('Eco/reef must skip pose and frustum work')}}
  assert(!mesh.visible&&!mesh.count)
  assert.deepEqual(Object.keys(mesh.geometry.attributes),['position','tint'])
  assert(mesh.geometry.index.count/3*maxVisibleFerries<=320)
  update({time:0},eye,never,true,false)
  assert(!mesh.visible&&!mesh.count)
  u.abyss.value=.32
  update({time:0},eye,never,false,false)
  assert(!mesh.visible&&!mesh.count)
  u.abyss.value=0
  update({time:0},new Vector3(0,2000,0),never,false,false)
  assert(!mesh.visible&&!mesh.count)
  update({time:0},eye,{intersectsSphere:()=>false},false,false)
  assert(!mesh.visible&&!mesh.count)
  update({time:0},eye,any,false,false)
  assert(mesh.visible&&mesh.count<=maxVisibleFerries)
})

test('reduced motion is static without rewriting instance rows and wrapping preserves the nearby image',()=>{
  const {mesh,update}=setup(),p=staticPose('opal'),eye=new Vector3(p.x+120,p.y,p.z)
  const local=new Matrix4(),shifted=new Matrix4()
  update({time:0},eye,any,false,true)
  assert(mesh.visible)
  mesh.getMatrixAt(0,local)
  const version=mesh.instanceMatrix.version,colorVersion=mesh.instanceColor.version
  update({time:20},eye.clone().addScalar(.037),any,false,true)
  assert.equal(mesh.instanceMatrix.version,version)
  assert.equal(mesh.instanceColor.version,colorVersion)
  const off=new Vector3(size,0,-size)
  update({time:20},eye.clone().add(off),any,false,true)
  mesh.getMatrixAt(0,shifted)
  assert(Math.abs(shifted.elements[12]-local.elements[12]-size)<.001)
  assert(Math.abs(shifted.elements[14]-local.elements[14]+size)<.001)
  update({time:20},eye,any,false,false)
  mesh.getMatrixAt(0,shifted)
  assert(Math.hypot(shifted.elements[12]-local.elements[12],shifted.elements[14]-local.elements[14])>75)
})

test('the Moonchalk entry frames a static ferry in the landscape chase view',()=>{
  const {mesh,update}=setup()
  const x=717,z=743,y=elevation(x,z)
  const camera=new PerspectiveCamera(53,896/414,.23,915)
  camera.position.set(x,y+2.32,z-6.14)
  camera.lookAt(x,y+.91,z+5)
  camera.updateMatrixWorld()
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  update({time:72},camera.position,frustum,false,true)
  assert(mesh.visible)
  const position=new Vector3()
  assert(Array.from({length:mesh.count},(_,i)=>{
    const m=new Matrix4()
    mesh.getMatrixAt(i,m)
    position.setFromMatrixPosition(m)
    const p=staticPose('moonchalk')
    return Math.hypot(position.x-p.x,position.z-p.z)
  }).some(error=>error<.001))
})
