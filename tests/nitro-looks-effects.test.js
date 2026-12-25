import assert from 'node:assert/strict'
import test from 'node:test'
import {Color,Object3D,Scene} from 'three'
import {makeEffects} from '../src/effects.js'

function rig(rival=false){
  const scene=new Scene(),hero=new Object3D(),effects=makeEffects(scene,rival)
  hero.userData.exhaust=[[-.54,.4,1.9],[.54,.4,1.9]]
  const [plume,embers,rush]=scene.children
  const uniforms=plume.material.uniforms
  const p={s:1500,v:43/3.6,nitro:1,rpm:5000,gear:2,boost:0,airY:0,pitch:0,roll:0}
  const tick=({fp=false,reduced=false,menu=false,eco=false,preview=false}={})=>
    effects.update(hero,p,1/60,fp,reduced,menu,eco,0,preview)
  return {scene,hero,p,tick,plume,embers,rush,uniforms}
}
const look=(effect,color=null)=>Object.freeze({effect,color})

test('exclusive decoration and color are independent without a new pool or draw',()=>{
  const {scene,hero,tick,plume,embers,rush,uniforms}=rig()
  const old=scene.children.slice(),color=uniforms.nitroColor.value
  const geo=embers.geometry,storage=geo.attributes.scatter.array
  tick()
  assert.equal(embers.visible,true)
  assert.equal(embers.geometry.instanceCount,24)
  for(const [i,name] of ['stock','bubbles','butterflies','hearts','stars'].entries()){
    for(const paint of [null,0,0xff57aa]){
      hero.userData.nitroLook=look(name,paint)
      for(const eco of [true,false]){
        tick({eco})
        assert.equal(uniforms.nitroShape.value,i)
        assert.equal(uniforms.nitroTint.value,paint===null?0:1)
        if(paint!==null)assert.deepEqual(uniforms.nitroColor.value.toArray(),new Color(paint).toArray())
        assert.equal(uniforms.nitroColor.value,color)
        assert.equal(plume.visible,true)
        assert.equal(embers.visible,true)
        assert.equal(embers.material.depthTest,true)
        assert.equal(rush.visible,false)
        assert.equal(geo.instanceCount,i?(eco?6:12):(eco?8:24))
        assert.deepEqual(scene.children,old)
        assert.equal(embers.geometry,geo)
        assert.equal(geo.attributes.scatter.array,storage)
      }
    }
  }
  hero.userData.nitroLook=null
  tick()
  assert.equal(uniforms.nitroShape.value,0)
  assert.equal(uniforms.nitroTint.value,0)
  assert.equal(geo.instanceCount,24)
})

test('a configured look cannot tint overrun, empty boost, Garage rev, Driver or reduced motion',()=>{
  const {hero,p,tick,plume,embers,rush,uniforms}=rig()
  hero.userData.nitroLook=look('hearts',0xed4e65)
  const plain=()=>{assert.equal(uniforms.nitroShape.value,0);assert.equal(uniforms.nitroTint.value,0)}
  tick({reduced:true});plain()
  assert(plume.visible&&!embers.visible&&!rush.visible)
  tick({fp:true});plain()
  assert(!plume.visible&&!embers.visible)
  tick({menu:true,preview:true});plain()
  assert(plume.visible&&!rush.visible,'only the original Garage rev feedback')
  p.nitro=0
  tick();plain()
  assert(!plume.visible&&!embers.visible,'empty physical boost makes no decoration')
  p.boost=.8
  tick();tick()
  p.boost=0
  tick();plain()
  assert(plume.visible,'stock uncolored overrun flame is intact')
  assert.equal(uniforms.tech.value,0)
})

test('no local garage look leaks to a rival effect',()=>{
  const {hero,tick,uniforms,scene}=rig(true)
  hero.userData.nitroLook=look('stars',0xaa44ff)
  tick()
  assert.equal(scene.children.length,2)
  assert.equal(uniforms.nitroTint.value,0)
  assert.equal(uniforms.nitroShape.value,0)
})

test('a validated rival finish controls only its own boost and resets on legacy peers',()=>{
  const {hero,tick,uniforms,scene,p}=rig(true)
  hero.userData.nitroLook=look('stars',0xaa44ff)
  hero.userData.remoteNitroLook=look('hearts',0x4488ee)
  tick()
  assert.equal(scene.children.length,2)
  assert.equal(uniforms.nitroTint.value,1)
  assert.equal(uniforms.nitroShape.value,3)
  hero.userData.remoteNitroLook=null
  tick()
  assert.equal(uniforms.nitroTint.value,0)
  assert.equal(uniforms.nitroShape.value,0)
  p.nitro=0
  tick()
  assert.equal(uniforms.nitroTint.value,0)
})
