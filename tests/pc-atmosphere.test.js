import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3,Vector4} from 'three'
import {makePcAtmosphere} from '../src/pc-atmosphere.js'
test('the atmospheric pass is opt-in, shared across scenes, and fully released when disabled',()=>{
  const a=new Scene(),b=new Scene(),air=makePcAtmosphere(),sun=new Vector3(-.171,.19,-1).normalize()
  air.update(a,false,0,0,sun);assert.equal(a.children.length,0)
  air.update(a,true,0,1,sun);assert.equal(a.children.length,0)
  air.update(a,true,1,0,sun);const mesh=a.children[0]
  assert.equal(a.children.length,1);assert(mesh.material.depthTest);assert(!mesh.material.depthWrite)
  assert.equal(mesh.geometry.index.count,6*32*16*6)
  assert.deepEqual(mesh.material.uniforms.sunlight.value.toArray(),sun.toArray())
  air.update(b,true,2,0,null);assert.equal(a.children.length,0);assert.equal(b.children[0],mesh)
  assert.equal(mesh.material.uniforms.sunlight.value.length(),0)
  air.update(b,true,3,1,null);assert(!mesh.visible)
  air.update(b,true,4,0,null);assert(mesh.visible)
  let disposed=0;mesh.geometry.addEventListener('dispose',()=>disposed++);mesh.material.addEventListener('dispose',()=>disposed++)
  air.update(b,false,5);air.dispose();assert.equal(disposed,2);assert.equal(b.children.length,0)
})

test('mobile-safe slabs halve geometry and blended coverage without halving medium thickness',()=>{
  const geometry=mobileSafe=>{
    const scene=new Scene(),air=makePcAtmosphere({mobileSafe})
    air.update(scene,true,3,0)
    const mesh=scene.children[0],{geometry,material}=mesh
    const stride=33*17
    const summary=[]
    for(let i=0;i<geometry.attributes.position.count;i+=stride){
      summary.push([geometry.attributes.position.getZ(i),geometry.attributes.thickness.getX(i)])
    }
    const result={summary,indices:geometry.index.count,vertex:material.vertexShader,fragment:material.fragmentShader}
    air.dispose()
    return result
  }
  const full=geometry(false),compact=geometry(true)
  assert.equal(compact.indices*2,full.indices)
  assert.deepEqual(full.summary,[[151,62],[98,44],[61,30],[35.5,21],[18.5,13],[8,8]])
  assert.deepEqual(compact.summary,[[129,106],[50.5,51],[14.5,21]])
  const sum=rows=>rows.reduce((a,[,thickness])=>a+thickness,0)
  assert.equal(sum(full.summary),178);assert.equal(sum(compact.summary),178)
  for(let i=0;i<compact.summary.length;i++){
    const [far,near]=full.summary.slice(2*i,2*i+2),[center,width]=compact.summary[i]
    assert.equal(width,far[1]+near[1])
    assert.equal(center,(far[0]*far[1]+near[0]*near[1])/width)
  }
  assert.equal(compact.vertex,full.vertex)
  assert.equal(compact.fragment,full.fragment)
})

test('desktop medium borrows the same cascade uniforms; compact and detached paths do not sample maps',()=>{
  const uniforms={pcShadowReady:{value:0},pcShadowNear:{value:null},pcShadowFar:{value:null},
    pcShadowNearView:{value:{}},pcShadowFarView:{value:{}}}
  const sun=new Vector3(-.171,.19,-1).normalize()
  const a=new Scene(),b=new Scene(),full=makePcAtmosphere(),compact=makePcAtmosphere({mobileSafe:true})
  compact.setShadows(uniforms);compact.update(b,true,20,0,sun)
  full.update(a,true,20,0,sun)
  const {geometry,material}=a.children[0],stock=material.vertexShader
  const handheld=b.children[0].material
  assert.equal(handheld.vertexShader,stock)
  assert.equal(handheld.uniforms.pcShadowReady,undefined)
  full.setShadows(uniforms)
  assert.equal(a.children[0].geometry,geometry)
  assert.equal(a.children[0].material,material)
  assert(material.vertexShader.includes('pcShadow(world)'))
  for(const key of Object.keys(uniforms))assert.equal(material.uniforms[key],uniforms[key])
  uniforms.pcShadowReady.value=1
  assert.equal(material.uniforms.pcShadowReady.value,1)
  full.setShadows(null)
  assert.equal(material.vertexShader,stock)
  for(const key of Object.keys(uniforms))assert.equal(material.uniforms[key],undefined)
  full.setShadows(uniforms);full.dispose()
  full.update(a,true,21,0,sun);assert.equal(a.children[0].material.uniforms.pcShadowReady,uniforms.pcShadowReady)
  compact.dispose();full.dispose()
})

test('local headlight frame follows the actual banked chassis; the street beacon cannot leak to a different world',()=>{
  const a=new Scene(),b=new Scene(),air=makePcAtmosphere(),car=new Scene()
  const bank={x:.63,y:.28,z:.49}
  a.userData.pcAirHaze=bank
  a.userData.pcAirBeacon=(position,beacon)=>beacon.set(position.x+8,17,position.z-11,.7)
  car.position.set(-7,12,23);car.rotation.set(-.19,1.3,.24,'YXZ')
  a.add(car);air.update(a,true,7,0,null,car)
  const {geometry,material}=a.children.at(-1),u=material.uniforms
  assert.equal(u.localAir.value,1);assert.deepEqual(u.warmBeacon.value.toArray(),[1,17,12,.7])
  const mounted=new Vector3(.73,.68,-2).applyMatrix4(car.matrixWorld)
  assert(mounted.applyMatrix4(u.worldToCar.value).distanceTo(new Vector3(.73,.68,-2))<1e-10)
  car.rotation.y+=Math.PI;air.update(b,true,8,0,null,car,419.2)
  assert.equal(b.children[0].geometry,geometry);assert.equal(b.children[0].material,material)
  assert.equal(u.warmBeacon.value.w,0);assert.equal(u.travel.value,419.2)
  assert(new Vector3(.73,.68,-2).applyMatrix4(car.matrixWorld).applyMatrix4(u.worldToCar.value).distanceTo(new Vector3(.73,.68,-2))<1e-10)
  air.update(b,true,9);assert.equal(u.localAir.value,0);assert.equal(u.travel.value,0)
  air.update(b,false,10);assert.equal(b.children.length,0)
})


test('bounded city street light inputs are copied and invalidated on scene changes',()=>{
  const a=new Scene(),b=new Scene(),air=makePcAtmosphere({mobileSafe:true})
  const lights=[new Vector4(2,5,12,1),new Vector4(40,8,7,.6),new Vector4(0,0,0,0),new Vector4(9,9,9,1)]
  air.update(a,true,0,0,null,null,0,lights)
  const {geometry,material}=a.children[0]
  assert.equal(geometry.index.count,3*32*16*6)
  const actual=material.uniforms.streetLights.value
  assert.deepEqual(actual.map(v=>v.toArray()),lights.slice(0,3).map(v=>v.toArray()))
  lights[0].w=0
  assert.equal(actual[0].w,1)
  air.update(b,true,0)
  assert.equal(a.children.length,0);assert.equal(b.children[0].geometry,geometry)
  assert(actual.every(v=>v.w===0))
  air.dispose()
})

test('aerial depth uses distinct weather and optical sun parameters; legacy calls reset them',()=>{
  const a=new Scene(),air=makePcAtmosphere({mobileSafe:true})
  const sun=new Vector3(.1,.2,-1).normalize()
  air.update(a,true,0,0,sun,null,30,null,1,.6,.35,false)
  const {geometry,material}=a.children[0]
  assert.deepEqual(material.uniforms.aerial.value.toArray(),[1,.6,.35,0])
  assert.deepEqual(material.uniforms.sunlight.value.toArray(),sun.toArray())
  air.update(a,true,0,0,null,null)
  assert.deepEqual(material.uniforms.aerial.value.toArray(),[0,0,1,1])
  assert.equal(material.uniforms.sunlight.value.length(),0)
  assert.equal(a.children[0].geometry,geometry)
  air.dispose()
})
