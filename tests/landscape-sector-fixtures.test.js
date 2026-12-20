import test from 'node:test'
import assert from 'node:assert/strict'
import {Fog,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {makeRidge} from '../src/city/ridge-view.js'
import {tougeCourse} from '../src/touge-track.js'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {stepSeconds} from '../src/physics/version.js'
import {setWeather} from '../src/conditions.js'
import {authoredStart,sectorTargets} from './landscape-sector-fixtures.js'

test('all sampled landscape sectors have a straight native-input path out of their fixture',()=>{
 for(const route of climbs)for(const sector of Object.keys(sectorTargets))for(const city of [true,false]){
  const {station,section}=authoredStart(route.index,sector)
  const expected=sectorTargets[sector]
  assert(Math.abs(station-expected)<=65&&section)
  const label=[route.name,sector,city?'City':'standalone'].join(' / ')
  const drive=city?new City(23,29,'sport'):new Drift(23,29)
  if(city){
   const lane=ridgePoint(route,crest-station,0)
   lane.azimuth+=Math.PI
   assert(drive.travel(route.id,0,lane),label)
  }else{
   assert(startPass(drive,'practice',1,{index:route.index,preset:'sport'}),label)
   drive.player.s=station
   drive.curvature=drive.course.curvature(station)
  }
  assert.equal(drive.player.v,0,label)
  const place=()=>city?crest-drive.player.climb:drive.player.s
  const hits=drive.hits,warps=drive.warps
  const pedal={steer:0,throttle:1}
  for(let n=0;n<960&&place()-station<24;n++){
   if(!city)activatePass(drive,pedal)
   drive.step(stepSeconds,pedal)
   if(!city)stepPass(drive)
  }
  assert(place()-station>=24,label+' did not progress')
  assert.equal(drive.hits,hits,label+' contacted a rail')
  assert.equal(drive.warps,warps,label+' unexpectedly warped')
 }
})

test('the sustained Violet Fang fixture has room for a native Gas pull plus browser overshoot',()=>{
 const gate=climbs[4],station=1845,course=tougeCourse(1,gate.index)
 assert.equal(gate.name,'Violet Fang')
 assert.equal(course.section(station).name,'Twin Needles')
 assert.equal(course.tunnel(station),false)
 for(const weather of ['clear','rain']){
  const drive=new City(23,29,'sport'),lane=ridgePoint(gate,crest-station,0)
  lane.azimuth+=Math.PI
  assert(drive.travel(gate.id,0,lane))
  setWeather(drive,weather)
  const place=()=>crest-drive.player.climb
  const hits=drive.hits,warps=drive.warps,pedal={steer:0,throttle:1}
  for(let n=0;n<960&&place()-station<90;n++)drive.step(stepSeconds,pedal)
  assert(place()-station>=90,weather+' stopped before the overshoot reserve')
  assert.equal(drive.hits,hits,weather+' contacted a rail')
  assert.equal(drive.warps,warps,weather+' unexpectedly warped')
 }
})

test('all sampled landscape sectors submit ordered terrain and connected deck windows',()=>{
 const u={clock:{value:0},valleyRange:{value:270},storm:{value:new Vector4()},
  reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:.9},
  zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
 const city=new Scene(),solo=new Scene(),material=new MeshBasicMaterial()
 city.fog=new Fog(0)
 const connected=makeRidge(city,u,material,material)
 const standalone=makeTouge(solo,u)
 const camera=new PerspectiveCamera(58.65,896/414,.23,915)
 function ordered(chunk){
  for(const item of chunk.children){
   if(!item.visible||!item.geometry?.index)continue
   const {start,count}=item.geometry.drawRange
   assert(Number.isSafeInteger(start)&&Number.isSafeInteger(count)&&start>=0&&count>0)
   assert(start+count<=item.geometry.index.count)
   assert(start%3===0&&count%3===0)
  }
 }
 try{
  for(const gate of climbs)for(const sector of Object.keys(sectorTargets)){
   const {station}=authoredStart(gate.index,sector)
   const course=tougeCourse(1,gate.index)
   const section=course.section(station).name
   camera.position.set(0,2.7-7.91*Math.tan(course.grade(station))*.89,7.91)
   camera.rotation.set(Math.atan(course.grade(station))*.81,-(course.heading(station+14)-course.heading(station))*.57,0,'YXZ')
   camera.setViewOffset(896,414,0,.101*414,896,414)
   camera.updateMatrixWorld()
   u.rideStats={chunks:0,faces:0,deck:0,lights:0,sky:0,buildMs:0,peakBuild:0}
   standalone(camera,course,station)
   assert(u.rideStats.chunks>0&&u.rideStats.faces>0,gate.name+' '+section+' standalone')
   solo.children[0].children.filter(chunk=>chunk.visible).forEach(ordered)
   const pose=ridgePoint(gate,crest-station,0),azimuth=pose.azimuth+Math.PI
   camera.clearViewOffset()
   camera.position.set(pose.x-7*Math.sin(azimuth),pose.altitude+2.7,pose.z+7*Math.cos(azimuth))
   camera.lookAt(pose.x+11*Math.sin(azimuth),pose.altitude+.9,pose.z-11*Math.cos(azimuth))
   camera.updateMatrixWorld()
   u.rideStats={chunks:0,faces:0,deck:0,lights:0,sky:0,buildMs:0,peakBuild:0}
   assert(connected({time:10,returnAt:-1,player:{...pose,mx:0,mz:0,azimuth}},camera,{valley:270},false,null))
   assert(u.rideStats.chunks>0&&u.rideStats.faces>0&&u.rideStats.deck>0,gate.name+' '+section+' City')
   city.children[0].children[0].children.filter(chunk=>chunk.visible).forEach(ordered)
  }
 }finally{connected.release();standalone.release();material.dispose()}
})

test('connected ridges reuse the wide camera product without changing submitted ranges',t=>{
 const scene=new Scene(),material=new MeshBasicMaterial()
 scene.fog=new Fog(0)
 const u={clock:{value:0},valleyRange:{value:270},storm:{value:new Vector4()},
  reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:.9},
  zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
 const draw=makeRidge(scene,u,material,material)
 const camera=new PerspectiveCamera(58.65,896/414,.23,915),viewProjection=camera.projectionMatrix.clone()
 const original=viewProjection.multiplyMatrices,empty=()=>({chunks:0,faces:0,deck:0,lights:0,sky:0})
 let products=0
 t.mock.method(Object.getPrototypeOf(viewProjection),'multiplyMatrices',function(a,b){
  if(a===camera.projectionMatrix&&b===camera.matrixWorldInverse)products++
  return original.call(this,a,b)
 })
 function render(game,projection){
  u.rideStats=empty()
  const before=products
  assert(draw(game,camera,{valley:270},false,null,projection))
  const value=Object.fromEntries(Object.keys(empty()).map(k=>[k,u.rideStats[k]]))
  const ranges=scene.children[0].children[0].children.filter(chunk=>chunk.visible)
    .map(chunk=>chunk.children.map(item=>[item.visible,item.geometry.drawRange.start,item.geometry.drawRange.count]))
  return [products-before,value,ranges]
 }
 try{
  for(const gate of climbs)for(const sector of Object.keys(sectorTargets)){
   const {station}=authoredStart(gate.index,sector)
   const pose=ridgePoint(gate,crest-station,0),azimuth=pose.azimuth+Math.PI
   camera.position.set(pose.x-7*Math.sin(azimuth),pose.altitude+2.7,pose.z+7*Math.cos(azimuth))
   camera.lookAt(pose.x+11*Math.sin(azimuth),pose.altitude+.9,pose.z-11*Math.cos(azimuth))
   camera.setViewOffset(896,414,0,30,896,414)
   camera.updateMatrixWorld()
   viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   const game={time:10,returnAt:-1,player:{...pose,mx:0,mz:0,azimuth}}
   const [oldWork,...oldFrame]=render(game,null)
   const [newWork,...newFrame]=render(game,viewProjection)
   assert.equal(oldWork,1)
   assert.equal(newWork,0)
   assert.ok(oldFrame[0].faces&&oldFrame[0].deck,gate.name+' '+sector)
   assert.deepEqual(newFrame,oldFrame,gate.name+' '+sector)
  }
 }finally{draw.release();material.dispose()}
})
