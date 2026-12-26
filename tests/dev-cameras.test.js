import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {DEV_CAMERAS,createDevCameraRig} from '../src/dev-cameras.js'

const pose=Object.freeze({x:0,y:0,z:0,heading:0,slip:0,speed:30,dt:1/60})
const make=(aspect=16/9)=>{
  const c=new PerspectiveCamera(55,aspect,.23,600)
  c.position.set(0,2.4,6);c.rotation.set(-.12,.02,-.018,'YXZ')
  c.updateMatrixWorld()
  return c
}
const stamp=c=>[...c.position.toArray(),...c.quaternion.toArray(),c.fov,c.near,c.far,...c.projectionMatrix.elements]
const finite=c=>stamp(c).every(Number.isFinite)
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
const point=(c,x,y,z)=>new Vector3(x,y,z).project(c)

test('each named rig is a distinct optical pose, not just another FOV',()=>{
  const keys=new Set(),poses=new Set()
  for(const item of DEV_CAMERAS){
    assert.ok(item.description.length>15)
    keys.add(item.id);const c=make()
    assert.equal(createDevCameraRig().apply(c,item.id,pose),true);assert.ok(finite(c))
    poses.add(c.position.toArray().map(n=>n.toFixed(2)).join(','))
  }
  assert.equal(keys.size,13);assert.equal(poses.size,13)
})
test('all 13 keep the next twelve metres in view on portrait, desktop and split aspects',()=>{
  for(const aspect of [.47,.82,1,1.78,2.18]){
    for(const recipe of DEV_CAMERAS){
      const c=make(aspect)
      createDevCameraRig().apply(c,recipe.id,pose)
      c.updateProjectionMatrix();c.updateMatrixWorld()
      for(const depth of [6,12]){
        const v=point(c,0,.15,-depth)
        assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z>0&&v.z<1,`${recipe.id} ${aspect}: ${v.toArray()}`)
      }
    }
  }
})
test('disabled, unknown and broken pose preserve stock transform AND projection',()=>{
  const c=make(),r=createDevCameraRig(),before=stamp(c)
  for(const id of ['off','stock','toString','',null,false]){
    assert.equal(r.apply(c,id,pose),false);assert.deepEqual(stamp(c),before)
  }
  assert.equal(r.apply(c,'left-shoulder',{...pose,heading:NaN}),false);assert.deepEqual(stamp(c),before)
})
test('a building across a side boom vetoes the mount immediately; no chatter on reopening',()=>{
  const c=make(),r=createDevCameraRig(),before=stamp(c)
  const wall={...pose,clearance:(x,y,z)=>x>1&&z<5?.45:1}
  assert.equal(r.apply(c,'right-shoulder',wall),false);assert.deepEqual(stamp(c),before)
  for(let i=0;i<5;i++){
    assert.equal(r.apply(c,'right-shoulder',{...pose,clearance:()=>1}),false)
    assert.deepEqual(stamp(c),before)
  }
  assert.equal(r.apply(c,'right-shoulder',{...pose,clearance:()=>1}),true)
  const stock=make();stock.position.set(.4,2.8,1);const safe=stamp(stock)
  assert.equal(createDevCameraRig().apply(stock,'quarter-panel',pose),false)
  assert.deepEqual(stamp(stock),safe)
})
test('teleports and resuming after background produce the fresh pose, not a long sweep',()=>{
  const c=make(),r=createDevCameraRig()
  r.apply(c,'drift-pivot',pose)
  for(const p of [{...pose,x:60,z:140,y:32,heading:2.81,slip:-.83},{...pose,dt:.8,heading:-1.55,slip:.69}]){
    const fresh=make()
    r.apply(c,'drift-pivot',p);createDevCameraRig().apply(fresh,'drift-pivot',p)
    assert.deepEqual(stamp(c),stamp(fresh))
  }
})
test('airborne height is not counted twice and near plane stays above a banked deck',()=>{
  const g=(x,z)=>15+x*.32-z*.18
  for(const m of DEV_CAMERAS){
    const c=make(),p={...pose,y:18,groundY:g}
    createDevCameraRig().apply(c,m.id,p)
    assert.ok(c.position.y>g(c.position.x,c.position.z)+3+c.near)
  }
  const bad=make()
  createDevCameraRig().apply(bad,'chin-mount',{...pose,speed:NaN,dt:Infinity,slip:Infinity,grade:NaN,groundY:()=>NaN})
  assert.ok(finite(bad))
})
test('shoulders mirror in car space; bumper and wheel mounts align to 90° turn',()=>{
  function camera(id,a){const c=make();createDevCameraRig().apply(c,id,{...pose,heading:a});return c}
  const a=camera('left-shoulder',0),b=camera('right-shoulder',0)
  close(a.position.x,-b.position.x);close(a.position.z,b.position.z)
  for(const id of ['chin-mount','arch-cam','roof-line']){
    const c=camera(id,Math.PI/2),orig=camera(id,0)
    close(c.position.x,-orig.position.z);close(c.position.z,orig.position.x)
    const forward=c.getWorldDirection(new Vector3())
    assert.ok(forward.x>.9)
  }
})
test('drift rail, corner preview and speed lens respond independently; reduced motion is still',()=>{
  const p={...pose,reset:true,slip:.8,speed:65},r=createDevCameraRig()
  const stock=make(),drift=make(),rush=make(),quiet=make(),slow=make()
  r.apply(stock,'drift-pivot',pose);r.apply(drift,'drift-pivot',p);assert.ok(drift.position.x<stock.position.x-1.6)
  r.apply(quiet,'drift-pivot',{...p,reduced:true});close(stock.position.x,quiet.position.x)
  r.apply(rush,'wide-sling',p);r.apply(slow,'wide-sling',{...p,speed:0})
  assert.ok(rush.fov>=slow.fov+5&&rush.position.z>slow.position.z+1)
  const fixed=make(),bend=make()
  const a=createDevCameraRig(),b=createDevCameraRig()
  a.apply(fixed,'apex-scout',pose);b.apply(bend,'apex-scout',pose)
  for(let i=1;i<=20;i++){
    // The renderer supplies fresh stock chase placement each frame.
    fixed.position.set(0,2,6);bend.position.set(0,2,6)
    a.apply(fixed,'apex-scout',pose);b.apply(bend,'apex-scout',{...pose,heading:i*.015})
  }
  assert.ok(bend.getWorldDirection(new Vector3()).x>fixed.getWorldDirection(new Vector3()).x+.35)
})
test('clock-rate invariance at 30 / 60 / 120 Hz and no spin on a +/-π wrap',()=>{
  function swing(hz){
    const c=make(),r=createDevCameraRig();r.apply(c,'drift-pivot',{...pose,heading:Math.PI-.015})
    for(let i=0;i<hz;i++){
      c.position.set(0,2,6)
      r.apply(c,'drift-pivot',{...pose,slip:.6,speed:51,heading:-Math.PI+.02,dt:1/hz})
      assert.ok(c.getWorldDirection(new Vector3()).z>.93)
    }
    return c
  }
  const a=swing(30),b=swing(60),c=swing(120)
  close(a.position.distanceTo(b.position),0);close(a.position.distanceTo(c.position),0)
})
