import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {angle,clamp} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {sites} from '../src/city/street-plan.js'
import {StreetState} from '../src/city/street.js'
import {makeStreetProps} from '../src/city/street-view.js'

// The west Dawn table occupies this historical break/replay ID and yaw.
const dawn=sites[7]
const table=dawn,fountain=sites.find(o=>o.kind==='fountain')
const pot=sites[6],urn=sites[5]

function impact(o,u,v){
  const street=new StreetState(),dx=u*o.cs+v*o.sn,dz=-u*o.sn+v*o.cs
  street.tick({time:10,setup:{mass:1350},player:{
    x:o.x-dx,z:o.z-dz,altitude:o.y,azimuth:o.yaw,airY:0,v:6,
    mx:6*o.sn,mz:-6*o.cs,vx:0,rollRate:0,pitchRate:0,dynamics:{yawRate:0}
  }},1/120)
  return street.active.has(o.id)
}

test('round furniture has no empty collision corners and still breaks on its visible body',()=>{
  assert.equal(fountain.kind,'fountain')
  assert.equal(pot.kind,'pot')
  assert.equal(urn.kind,'urn')
  const fixtures=[
    [fountain,3.10,-3.50,2.60,-1.50],
    [pot,1.49,-2.30,1.60,-1.40],
    [urn,1.40,-2.22,1.40,-1.40]
  ]
  for(const [object,x,z,hitX,hitZ] of fixtures)for(const side of [-1,1]){
    assert.equal(impact(object,side*x,z),false,object.kind+' empty corner')
    assert.equal(impact(object,side*hitX,hitZ),true,object.kind+' visible vessel')
  }
})

test('the Dawn table trips on either chair back, not an empty corner beneath the shade',()=>{
  assert.deepEqual([table.kind,table.x,table.z],['table',-501,76])
  for(const side of [-1,1]){
    assert.equal(impact(table,side*2.33,-1.42),true)
    assert.equal(impact(table,side*2.05,-2.43),false)
  }
})

test('ordinary City driving takes a tangent around the stone fountain in both directions',()=>{
  for(const s of [-1,1]){
    const game=new City(173,0,'sport')
    const q=Math.SQRT1_2,dx=3.54*q,dz=3.54*q,yaw=s>0?Math.PI*.25:-Math.PI*.75
    const site=fountain,start=-2.7*s,end=2.7*s
    assert(game.travel('orbital',0,{x:site.x+dx+start*q,z:site.z+dz-start*q,azimuth:yaw}))
    const p=game.player
    let done=false
    for(let i=0;i<1400;i++){
      const lateral=(p.x-site.x+p.z-site.z)*q
      const progress=(p.x-site.x-p.z+site.z)*q
      if(progress*s>=end*s){done=true;break}
      const steer=clamp(angle(yaw-p.azimuth)*.8+(3.54-lateral)*s*.08,-.2,.2)
      game.step(1/120,{throttle:.34,steer})
    }
    assert.ok(done)
    assert.deepEqual([game.hits,game.streets.total,game.trafficFlow.destroyed],[0,0,0])
  }
})

test('chase-camera fading cannot hide the table just in front of or behind the bumper',()=>{
  const scene=new Scene(),gen=makeStreetProps(scene,{reach:{value:464}},()=>{})
  let step;do step=gen.next();while(!step.done)
  const update=step.value,cam=new PerspectiveCamera(55,896/414,.08,1200)
  const camera=(z,carZ)=>{
    cam.position.set(dawn.x,2.4,z)
    cam.lookAt(dawn.x,1,z-6)
    cam.updateMatrixWorld()
    const pv=new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    update({time:1,player:{x:dawn.x,z:carZ,altitude:0},streets:{active:new Map()}},cam,
      new Frustum().setFromProjectionMatrix(pv),false,false)
    const target=scene.children.filter(m=>m.isInstancedMesh&&m.visible)
    for(const mesh of target)for(let i=0;i<mesh.count;i++){
      const a=mesh.instanceMatrix.array
      if(a[i*16+12]===dawn.x&&a[i*16+14]===dawn.z)return mesh.geometry.attributes.event.getW(i)
    }
    return 0
  }
  assert.ok(camera(81.7,77.7)>.95,'keep solid table ahead of player at full visibility')
  assert.ok(camera(81,75.1)>=.5,'fade, but do not erase, a table behind the player')
})
