import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Frustum,Matrix4} from 'three'
import {climbs,crest} from '../src/city/climbs.js'
import {sampleRoad} from '../src/city/ridge-road.js'
import {commitCityProjection,passChase} from '../src/city/pass-camera.js'
import {positionShot} from '../src/replay/cameras.js'
import {DriveCamera} from '../src/drive-camera.js'

function instrument(camera){
  let count=0
  const update=camera.updateProjectionMatrix.bind(camera)
  camera.updateProjectionMatrix=()=>{count++;update()}
  return ()=>count
}
function snapshot(cam){
  cam.updateMatrixWorld()
  const matrix=new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  return [cam.view,cam.aspect,cam.fov,cam.position.toArray(),cam.quaternion.toArray(),
    cam.projectionMatrix.toArray(),cam.projectionMatrixInverse.toArray(),
    new Frustum().setFromProjectionMatrix(matrix).planes.map(p=>[...p.normal.toArray(),p.constant])]
}
test('City commits one final projection with the exact legacy view and culling planes',()=>{
  let total=0,oldCount=0,newCount=0
  for(const gate of climbs)for(const [w,h] of [[896,414],[414,896]])for(const rear of [false,true]){
    const before=new PerspectiveCamera(54,w/h,.23,915),after=before.clone()
    const oldUpdates=instrument(before),newUpdates=instrument(after)
    const previous=passChase(),current=passChase(),legacyMount=new DriveCamera(),mount=new DriveCamera()
    for(const [i,d] of [661,708,crest-7,crest+10,crest+39,crest+42].entries()){
      const q=sampleRoad(gate,d,{})
      const player={ridge:gate.pose,climb:d,x:q.x,z:q.z,altitude:q.y,v:55,slip:.38,nitro:.5,airY:.1,strut:.04,roll:.04,
        azimuth:Math.atan2(q.fx,-q.fz)}
      // Follow a pass, disable the optional lens, then take a cinematic shot
      // and leave the pass. Offsets must not survive those transitions.
      const options={player,ground:{side:.3},city:true,lookBack:rear,shot:i===3?'front':null}
      const args=[w,h,null,false,false,1/60,1,.4,i===0,i<3,.5,'chase']
      before.clearViewOffset()
      for(const cam of [before,after]){
        cam.position.set(q.x+2,q.y+2,q.z+5)
        cam.rotation.set(.05,.2,0,'YXZ')
        cam.fov=w<h?64:53
      }
      const oldOffset=previous(options,before,...args)
      if(oldOffset!==undefined)before.setViewOffset(w,h,0,oldOffset,w,h)
      legacyMount.apply(before,player,1/60,true,i===0,false,true)
      if(options.shot)positionShot(before,options)
      before.updateProjectionMatrix()

      const offset=current(options,after,...args)
      mount.apply(after,player,1/60,true,i===0,false,true)
      if(options.shot)positionShot(after,options)
      commitCityProjection(after,w,h,offset)
      assert.deepEqual(snapshot(after),snapshot(before))
      total++
    }
    oldCount+=oldUpdates()
    newCount+=newUpdates()
  }
  assert.equal(total,climbs.length*24)
  assert.equal(newCount,total)
  assert.equal(oldCount,total*2+climbs.length*12)
})
