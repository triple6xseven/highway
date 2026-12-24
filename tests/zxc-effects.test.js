import assert from 'node:assert/strict'
import test from 'node:test'
import {Object3D,Scene,Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {makeEffects} from '../src/effects.js'
import {optics} from '../src/illumination.js'

test('Side-exit jets and all associated effects share one direction and reset when switching cars',()=>{
  const scene=new Scene(),fx=makeEffects(scene),rear=new Object3D(),side=new Object3D()
  rear.userData.exhaust=[[-.69,.211,2.292],[.69,.211,2.292]]
  side.userData.exhaust=[[1,.236,.53],[1,.236,.688]]
  side.userData.exhaustSide=1
  const player={s:1500,v:27.8,nitro:1,rpm:5000,gear:2,boost:0,airY:0,pitch:0,roll:0}
  const [plume,embers,rush]=scene.children,uniforms=plume.material.uniforms
  const tick=hero=>fx.update(hero,player,1/60,false,false,false,false)
  tick(rear)
  assert.equal(uniforms.pipeSide.value,0)
  tick(side)
  assert.equal(uniforms.pipeSide.value,1)
  assert.equal(embers.material.uniforms.pipeSide,uniforms.pipeSide)
  assert.deepEqual(uniforms.pipes.value.slice(0,2).map(p=>p.toArray()),side.userData.exhaust)
  assert.equal(plume.geometry.instanceCount,2)
  assert(plume.visible&&embers.visible)
  assert.equal(scene.children.length,3)
  for(const shader of [plume.material.vertexShader,embers.material.vertexShader]){
    assert.match(shader,/orientJet\(p,tip\)/)
    assert.match(shader,/pipeWake\*smoothstep/)
  }
  tick(rear)
  assert.equal(uniforms.pipeSide.value,0,'no lateral jet leaks to the next car')
  assert.equal(rush.material.uniforms.pipeSide,uniforms.pipeSide)
})

test('ZXC two restrained tail-light halos follow the individual lower E46 red cells',()=>{
  const [inner,outer]=optics[31]
  assert.equal(optics[31].length,2)
  assert(inner[0]>.47&&inner[0]<.56&&outer[0]>.70&&outer[0]<.81)
  for(const [x,y,z,rx,ry,gain] of [inner,outer]){
    assert(y-ry>.60&&y+ry<=.7561,'halo never washes over the upper clear strip')
    assert(z>2.21&&z<2.24&&rx<.2&&gain<.65)
  }
  assert(inner[0]+inner[3]<outer[0]+outer[3],'separate cell extents')
  const car=makeCar(0xc2cbd8,'hero',31,{},true),ray=new Raycaster()
  try{
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0]
    for(const s of [-1,1])for(const [x,y,z] of optics[31]){
      ray.set(new Vector3(s*x,y,3),new Vector3(0,0,-1))
      const hit=ray.intersectObject(body,false)[0]
      assert(hit&&body.geometry.attributes.finish.getW(hit.face.a)===2,'each halo is centred on real red glazing')
      assert(hit.point.z<=z+.002&&z-hit.point.z<.065,'halo stays near the lamp depth')
    }
  }finally{car.userData.release()}

})

test('side wake follows longitudinal slipstream rather than camera, City speed magnitude or rush overlay',()=>{
  for(const rival of [false,true]){
    const hero=new Object3D(),scene=new Scene(),fx=makeEffects(scene,rival),u=scene.children[0].material.uniforms
    hero.userData.exhaust=[[1.01,.237,.53],[1.01,.237,.688]];hero.userData.exhaustSide=1
    hero.rotation.y=1.2
    const p={s:0,v:0,gear:2,nitro:1,boost:0,airY:0,pitch:0,roll:0}
    const tick=(menu=false)=>{fx.update(hero,p,1/60,false,false,menu,false,0,menu);return u.pipeWake.value}
    const rest=tick(true);assert(rest>0&&rest<.10)
    p.v=28
    const highway=tick();assert(highway>.4&&highway<.65)
    const a=1.31
    Object.assign(p,{azimuth:a,mx:28*Math.sin(a),mz:-28*Math.cos(a)})
    assert(Math.abs(tick()-highway)<1e-10)
    Object.assign(p,{mx:28*Math.cos(a),mz:28*Math.sin(a)})
    assert(Math.abs(tick()-rest)<1e-10,'pure crosswise travel is not a headwind')
    Object.assign(p,{mx:-18*Math.sin(a),mz:18*Math.cos(a)})
    assert(tick()<0,'a reversing City car has a tailwind despite its positive speed readout')
    assert.deepEqual(scene.children[0].quaternion.toArray(),hero.quaternion.toArray())
    assert.deepEqual(u.pipes.value[1].toArray(),hero.userData.exhaust[1])
    hero.userData.exhaustSide=0;assert.equal(tick(),0)
  }
})
