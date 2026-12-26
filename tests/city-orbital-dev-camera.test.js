import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {City} from '../src/city/drive.js'
import {climbByIndex,crest} from '../src/city/climbs.js'
import {ridgePoint,roadFloor} from '../src/city/ridge-road.js'
import {cityDevGroundY} from '../src/city/view.js'
import {DEV_CAMERAS,createDevCameraRig} from '../src/dev-cameras.js'
import {SKATE_CAMERAS} from '../src/skate-camera-lab.js'
import {angle,clamp,elevation} from '../src/city/atlas.js'

const gate=climbByIndex(14)
const oldGroundY=(p,x,z)=>p.ridge?p.altitude-p.airY+((z-p.z)*(-Math.cos(p.azimuth))+(x-p.x)*Math.sin(p.azimuth))*p.grade:elevation(x,z)
const makeGame=()=>new City(1,0,'sport')
function park(game,s,side,direction,headingOffset=0){
  const p=game.player,pose=ridgePoint(gate,crest-s,side)
  assert(game.travel(gate.id,0,{...pose,azimuth:angle(pose.azimuth+direction+headingOffset)}))
  roadFloor(p,game.ground)
  assert(game.ground.banked)
}
function frame(game,id,aspect,groundY){
  const p=game.player,{fx,fz,side,width}=game.ground
  const camera=new PerspectiveCamera(54,aspect,.23,915)
  camera.position.set(p.x-6.1*Math.sin(p.azimuth),p.altitude+2.32,p.z+6.1*Math.cos(p.azimuth))
  camera.lookAt(p.x+5*Math.sin(p.azimuth),p.altitude+.9,p.z-5*Math.cos(p.azimuth))
  camera.updateMatrixWorld()
  const active=createDevCameraRig().apply(camera,id,{x:p.x,y:p.altitude,z:p.z,heading:p.azimuth,speed:30,slip:.25,dt:1/60,reset:true,grade:p.grade,tallWing:false,groundY,
    clearance:(x,y,z)=>{const lateral=fx*(z-p.z)-fz*(x-p.x);return Math.abs(lateral)<.001?1:clamp((width-.39-Math.sign(lateral)*side)/Math.abs(lateral),0,1)}})
  if(!active)return
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  // Independently project the near plane's corners onto actual physical
  // road contacts, rather than evaluating the approximation under test.
  const sample={ridge:p.ridge},contact={},point=new Vector3()
  const exact=(x,z)=>{Object.assign(sample,{x,z,climb:p.climb});return roadFloor(sample,contact).y}
  let near=Infinity
  for(const x of [-1,0,1])for(const y of [-1,0,1]){
    point.set(x,y,-1).unproject(camera)
    near=Math.min(near,point.y-exact(point.x,point.z))
  }
  return {eye:camera.position.y-exact(camera.position.x,camera.position.z),near}
}

test('native banked Axle study previously placed the actual camera below the road',()=>{
  const game=makeGame(),p=game.player
  park(game,1737.5,4,0)
  const old=frame(game,'axle-study',896/414,(x,z)=>oldGroundY(p,x,z))
  const fixed=frame(game,'axle-study',896/414,(x,z)=>cityDevGroundY(p,game.ground,x,z))
  assert(old.eye<-.6&&old.near<-.79,'the old grade-only camera really clipped its own driving ribbon')
  assert(fixed.eye>1.1&&fixed.near>.8,'the corrected camera and entire sampled near plane are clear')
  console.log('native Orbital Axle camera before/after',{old,fixed})
})

test('all 19 native banked mounts keep the physical near plane clear in portrait and landscape, mirrored headings and lanes',()=>{
  const game=makeGame(),p=game.player
  let compared=0,broken=0,minimum=Infinity,bankMin=Infinity,bankMax=-Infinity
  for(const s of [137,320,748,915,1260,1565,1712.5,1737.5,1762.5,2170])for(const side of [-4,0,4])
    for(const dir of [0,Math.PI])for(const yaw of [-.45,0,.45]){
      park(game,s,side,dir,yaw)
      bankMin=Math.min(bankMin,p.bank);bankMax=Math.max(bankMax,p.bank)
      for(const aspect of [896/414,414/896])for(const recipe of [...DEV_CAMERAS,...SKATE_CAMERAS]){
        const old=frame(game,recipe.id,aspect,(x,z)=>oldGroundY(p,x,z))
        const fixed=frame(game,recipe.id,aspect,(x,z)=>cityDevGroundY(p,game.ground,x,z))
        assert.equal(!!fixed,!!old,'lateral rail veto stays unchanged')
        if(!fixed)continue
        compared++
        if(old.near<0)broken++
        minimum=Math.min(minimum,fixed.near)
        assert(fixed.eye>.35&&fixed.near>.1,`${recipe.id} ${s} ${side} ${dir} ${yaw} ${aspect}`)
      }
    }
  assert(compared>5000&&broken>50&&bankMin<-.35&&bankMax>.35)
  console.log('native Orbital camera sweep',{compared,broken,minimum,bankMin,bankMax})
})

test('banked reference preserves airborne height and flat or ordinary street expressions exactly',()=>{
  const game=makeGame(),p=game.player
  park(game,748,-4,Math.PI)
  const point={x:p.x+2.3,z:p.z-1.6},before=cityDevGroundY(p,game.ground,point.x,point.z)
  p.airY+=1.2;p.altitude+=1.2
  assert(Math.abs(cityDevGroundY(p,game.ground,point.x,point.z)-before)<1e-10)
  for(const index of [0,5,13,16])for(const s of [72,143,748,1950]){
    const flat=climbByIndex(index),pose=ridgePoint(flat,crest-s,1)
    assert(game.travel(flat.id,0,pose));roadFloor(p,game.ground)
    assert(!game.ground.banked)
    for(const dx of [-3.1,-0,0,2.1])for(const dz of [-5,0,8]){
      assert(Object.is(cityDevGroundY(p,game.ground,p.x+dx,p.z+dz),oldGroundY(p,p.x+dx,p.z+dz)))
    }
  }
  assert(game.travel('glass'))
  assert(!p.ridge)
  for(const [dx,dz] of [[0,0],[3.1,7.4],[-1.2,-4.8]])assert.equal(cityDevGroundY(p,{banked:true,gx:1,gz:1},p.x+dx,p.z+dz),oldGroundY(p,p.x+dx,p.z+dz))
})
