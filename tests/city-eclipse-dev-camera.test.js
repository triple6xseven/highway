import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {City} from '../src/city/drive.js'
import {climbByIndex,crest} from '../src/city/climbs.js'
import {ridgePoint,roadFloor} from '../src/city/ridge-road.js'
import {createCityDevClearance,cityDevGroundY} from '../src/city/view.js'
import {DEV_CAMERAS,createDevCameraRig} from '../src/dev-cameras.js'
import {SKATE_CAMERAS} from '../src/skate-camera-lab.js'
import {angle,clamp} from '../src/city/atlas.js'
import {boomLength} from '../src/city/walls.js'

const gate=climbByIndex(15),branch=gate.branch,wide=896/414,narrow=414/896
const oldClearance=(p,ground,x,y,z,shelters)=>{
  const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz)
  if(len<.001)return 1
  if(p.ridge){const {fx,fz,side,width}=ground,lateral=fx*dz-fz*dx
    return Math.abs(lateral)<.001?1:clamp((width-.39-Math.sign(lateral)*side)/Math.abs(lateral),0,1)}
  return clamp(boomLength(p,-dx/len,dz/len,p.altitude+1.12,y-(p.altitude+1.12),len,shelters)/len,0,1)
}
function park(game,s,side,direction=0,offset=0){
  const p=game.player,pose=ridgePoint(gate,crest-s,side)
  assert(game.travel(gate.id,0,{...pose,azimuth:angle(pose.azimuth+direction+offset)}))
  roadFloor(p,game.ground)
  assert(game.ground.paved)
}
function evaluate(game,camera){
  const p=game.player,probe={ridge:p.ridge},contact={},row={},point=new Vector3()
  // Use independent physical projection of every quarter-metre along the
  // actual eye segment. The guard uses a much coarser one-metre stencil.
  const margin=(x,z)=>{
    Object.assign(probe,{x,z,climb:p.climb});roadFloor(probe,contact)
    branch.motionBounds(p.climb,game.ground.side,probe.climb,row)
    return Math.min(contact.side-row.min,row.max-contact.side)
  }
  const {x,z}=camera.position,dx=x-p.x,dz=z-p.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25))
  let segment=Infinity,near=Infinity
  for(let i=1;i<=steps;i++)segment=Math.min(segment,margin(p.x+dx*i/steps,p.z+dz*i/steps))
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  for(const a of [-1,0,1])for(const b of [-1,0,1]){
    point.set(a,b,-1).unproject(camera)
    near=Math.min(near,margin(point.x,point.z))
  }
  return {eye:margin(x,z),segment,near}
}
function frame(game,id,aspect,clearance,rig=createDevCameraRig(),reset=true){
  const p=game.player,camera=new PerspectiveCamera(54,aspect,.23,915)
  camera.position.set(p.x-6.1*Math.sin(p.azimuth),p.altitude+2.32,p.z+6.1*Math.cos(p.azimuth))
  camera.lookAt(p.x+5*Math.sin(p.azimuth),p.altitude+.9,p.z-5*Math.cos(p.azimuth));camera.updateMatrixWorld()
  const before=[...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov]
  const active=rig.apply(camera,id,{x:p.x,y:p.altitude,z:p.z,heading:p.azimuth,speed:30,slip:.25,dt:1/60,reset,grade:p.grade,tallWing:false,
    groundY:(x,z)=>cityDevGroundY(p,game.ground,x,z),clearance:(x,y,z)=>clearance(p,game.ground,x,y,z,game.streets?.shelters)})
  if(!active){assert.deepEqual([...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov],before,'veto preserves the stock eye');return {active:false}}
  return {active:true,...evaluate(game,camera)}
}
const guard=createCityDevClearance()
function staticLane(p,ground,x,y,z){
  const {fx,fz,side}=ground,lateral=fx*(z-p.z)-fz*(x-p.x),row=branch.bounds(p.climb,side,{})
  return Math.abs(lateral)<.001?1:clamp((lateral>0?row.max-.39-side:side-row.min-.39)/Math.abs(lateral),0,1)
}

test('native Eclipse inner rail rejects the former scalar-width camera void, without disabling a safe mount',()=>{
  const game=new City(1,0,'sport')
  park(game,500,8.75)
  const old=frame(game,'quarter-panel',wide,oldClearance),fixed=frame(game,'quarter-panel',wide,guard)
  assert(old.active&&old.eye<-2&&old.segment<-2&&old.near<0)
  assert(!fixed.active)
  park(game,500,0)
  const safe=frame(game,'quarter-panel',wide,guard)
  assert(safe.active&&safe.segment>0&&safe.near>0)
  console.log('Eclipse scalar envelope witness',{old,fixed,safe})
})

test('a selected row alone is insufficient during an angled split, and a legal eye alone can cross the gap before merging',()=>{
  const game=new City(1,0,'sport')
  const side=branch.strip(crest-195,-1,{}).max-.75
  // The actual moving edge, not the current station's outer width, decides
  // whether the low portrait telephoto boom may be used.
  park(game,195,side,0,-.45)
  const staticResult=frame(game,'tele-chase',narrow,staticLane),fixed=frame(game,'tele-chase',narrow,guard)
  assert(staticResult.active&&staticResult.segment<-1)
  assert(!fixed.active)
  // A second minimal counterexample ends on a real shared plaza, but the
  // line from the car to that eye crossed the still-separated deck's edge.
  park(game,2159,8.75,0,-.45)
  const eyeOnly=frame(game,'quarter-panel',wide,oldClearance),fixedMerge=frame(game,'quarter-panel',wide,guard)
  assert(eyeOnly.active&&eyeOnly.eye>5&&eyeOnly.segment<-1)
  assert(!fixedMerge.active)
  console.log('Eclipse angled split / legal-eye gap witnesses',{staticResult,fixed,eyeOnly,fixedMerge})
})

test('all 19 advanced mounts use the physical corridor in both splits, directions and phone orientations',()=>{
  const game=new City(1,0,'sport')
  let active=0,oldUnsafe=0,minimum=Infinity,near=Infinity
  for(const s of [195,205,325,500,745,1010,1365,1480,1905,2050,2159])for(const lane of [-1,0,1]){
    const row=branch.strip(crest-s,lane,{})
    for(const side of [row.min+.75,(row.min+row.max)*.5,row.max-.75])for(const dir of [0,Math.PI])for(const yaw of [-.45,0,.45]){
      park(game,s,side,dir,yaw)
      for(const aspect of [wide,narrow])for(const {id} of [...DEV_CAMERAS,...SKATE_CAMERAS]){
        const old=frame(game,id,aspect,oldClearance),fixed=frame(game,id,aspect,guard)
        if(old.active&&Math.min(old.near,old.segment)<0)oldUnsafe++
        if(!fixed.active)continue
        active++;minimum=Math.min(minimum,fixed.segment);near=Math.min(near,fixed.near)
        assert(fixed.segment>.1&&fixed.near>.1,`${id} ${s} lane${lane} ${aspect} ${side}`)
      }
    }
  }
  assert(active>10000&&oldUnsafe>1000)
  console.log('Eclipse corridor camera sweep',{active,oldUnsafe,minimum,near})
})

test('the same viewport guard preserves physical player and legacy street, flat and banked clearance exactly',()=>{
  const game=new City(1,0,'sport'),p=game.player
  park(game,750,0)
  const state={...p,dynamics:{...p.dynamics}},ground={...game.ground}
  guard(p,game.ground,p.x+2,p.altitude+2,p.z+4,game.streets?.shelters)
  assert.deepEqual(p,state);assert.deepEqual(game.ground,ground)
  assert.equal(guard(p,game.ground,p.x+30,p.altitude,p.z),0,'never run an unbounded projection')
  for(const index of [0,5,14,16]){
    const g=climbByIndex(index);assert(game.travel(g.id,0,ridgePoint(g,crest-748,1)))
    roadFloor(p,game.ground)
    for(const dx of [-5,-.001,-0,0,.001,4])for(const dz of [-5,0,7]){
      const args=[p,game.ground,p.x+dx,p.altitude+2,p.z+dz,game.streets?.shelters]
      assert(Object.is(guard(...args),oldClearance(...args)))
    }
  }
  assert(game.travel('glass'))
  for(const [dx,dz] of [[0,0],[4,5],[-3,1]]){
    const args=[p,game.ground,p.x+dx,p.altitude+2,p.z+dz,game.streets?.shelters]
    assert(Object.is(guard(...args),oldClearance(...args)))
  }
})
