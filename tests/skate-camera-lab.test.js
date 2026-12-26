import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three'
import {createDevCameraRig,isRigCamera} from '../src/dev-cameras.js'
import {SKATE_CAMERAS,isSkateCamera} from '../src/skate-camera-lab.js'
import {CAMERA_OPTIONS,DEFAULT_CAMERA_ORDER,normalizeCameraOrder,isAdvancedCamera} from '../src/camera-presets.js'

const base=Object.freeze({x:0,y:0,z:0,heading:0,slip:0,speed:30,dt:1/60})
const snap=c=>[...c.position.toArray(),...c.quaternion.toArray(),c.fov]
const stock=(aspect=2.16)=>{const c=new PerspectiveCamera(55,aspect,.23,600);c.position.set(0,2.4,6);return c}
function frame(r,id,over={},aspect=2.16){
  const c=stock(aspect)
  assert.ok(r.apply(c,id,{...base,...over}),id)
  return c
}

test('filmer choices cannot leak into persisted presets or existing camera button order',()=>{
  const ids=SKATE_CAMERAS.map(c=>c.id)
  assert.equal(new Set(ids).size,6)
  assert.equal(CAMERA_OPTIONS.length,18)
  for(const id of ids){assert.ok(isRigCamera(id)&&isSkateCamera(id));assert.equal(isAdvancedCamera(id),false)}
  assert.deepEqual(normalizeCameraOrder(ids),DEFAULT_CAMERA_ORDER)
  assert.deepEqual(normalizeCameraOrder([ids[3],'cockpit',ids[2],'left-shoulder']),['cockpit','left-shoulder'])
  assert.equal(isRigCamera('toString'),false)
})
test('all six shots submit distinct finite poses with the car in frame in portrait and landscape',()=>{
  for(const aspect of [.46,1,2.16]){
    const poses=new Set()
    for(const {id} of SKATE_CAMERAS){
      const c=frame(createDevCameraRig(),id,{},aspect)
      poses.add(c.position.toArray().map(n=>n.toFixed(2)).join(':'))
      assert.ok(snap(c).every(Number.isFinite))
      c.updateProjectionMatrix();c.updateMatrixWorld()
      const v=new Vector3(0,.78,0).project(c)
      assert.ok(Math.abs(v.x)<.99&&Math.abs(v.y)<.99&&v.z>0&&v.z<1,id+' '+aspect+': '+v.toArray())
    }
    assert.equal(poses.size,6)
  }
})
test('tripod holds a physical ground point while the actor passes, including on rebased roads',()=>{
  const city=createDevCameraRig(),road=createDevCameraRig()
  const a=frame(city,'lab-curb-tripod',{z:3,groundY:()=>.1})
  const b=frame(city,'lab-curb-tripod',{z:.5,y:2,groundY:()=>.1})
  assert.deepEqual(a.position.toArray(),b.position.toArray())
  assert.ok(a.quaternion.angleTo(b.quaternion)>.12)
  const c=frame(road,'lab-curb-tripod',{roadTravel:100})
  const d=frame(road,'lab-curb-tripod',{roadTravel:102.5})
  assert.ok(Math.abs(d.position.z-c.position.z-2.5)<1e-8)
  const e=frame(road,'lab-curb-tripod',{roadTravel:185})
  assert.deepEqual(snap(e),snap(frame(createDevCameraRig(),'lab-curb-tripod',{roadTravel:185})))
})
test('truck passing a long film line stays in range without tripod cuts; reduced motion uses a tracking eye',()=>{
  const rig=createDevCameraRig(),id='lab-curb-tripod';let prev
  for(let n=0;n<240;n++){
    const c=frame(rig,id,{z:-.65*n})
    if(prev)assert.ok(prev.distanceTo(c.position)<.651,'smooth replant')
    assert.ok(Math.hypot(c.position.x,c.position.z+.65*n)<12)
    prev=c.position
  }
  for(const z of [-157,-158,-159]){
    const c=frame(rig,id,{z,reduced:true}),fresh=frame(createDevCameraRig(),id,{z,reduced:true})
    assert.deepEqual(snap(c),snap(fresh))
  }
  assert.deepEqual(snap(frame(rig,id,{z:-160})),snap(frame(createDevCameraRig(),id,{z:-160})))
})
test('crane interpolates between height keys, pocket arcs around the tail, pullback watches the driver',()=>{
  const fresh=(id,over)=>frame(createDevCameraRig(),id,over)
  const low=fresh('lab-crane-drop',{speed:80}),high=fresh('lab-crane-drop',{speed:0})
  assert.ok(high.position.y-low.position.y>3)
  assert.deepEqual(snap(fresh('lab-crane-drop',{speed:80,reduced:true})),snap(high))
  const a=fresh('lab-pocket-arc',{slip:-.9}),b=fresh('lab-pocket-arc',{slip:.9})
  assert.ok(Math.abs(a.position.x-b.position.x)>4)
  assert.ok(Math.abs(Math.hypot(a.position.x,a.position.z)-Math.hypot(b.position.x,b.position.z))<1e-8)
  assert.ok(fresh('lab-nose-pull',{}).getWorldDirection(new Vector3()).z>.74)
})
test('all mounts preserve the stock render behind blockers and reset on teleport/delayed frames',()=>{
  for(const {id} of SKATE_CAMERAS){
    const c=stock(),before=snap(c),r=createDevCameraRig()
    assert.equal(r.apply(c,id,{...base,clearance:()=>.5}),false);assert.deepEqual(snap(c),before)
    const p={x:65,z:113,y:4,heading:1.75,slip:.8,dt:.8,groundY:(x,z)=>2+.01*z}
    const got=frame(r,id,p)
    assert.deepEqual(snap(got),snap(frame(createDevCameraRig(),id,p)))
    assert.ok(got.position.y>p.groundY(got.position.x,got.position.z)+.38)
  }
})
