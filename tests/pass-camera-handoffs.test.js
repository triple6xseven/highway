import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Quaternion,Vector3} from 'three'
import {passChase,commitCityProjection} from '../src/city/pass-camera.js'
import {ChaseMount,cityChaseBearing} from '../src/chase-mount.js'
import {climbs,crest} from '../src/city/climbs.js'
import {sampleRoad} from '../src/city/ridge-road.js'
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v))
// A controlled spin at fixed ground speed on the sampled Foxfire road.
// Exercise the same world pose, final pass rig and projection used by City,
// without relying on a car hitting exactly the same corner at each rate.
function sample(turn,rate,w,h){
  const c=new PerspectiveCamera(55,w/h,.23,915),pass=passChase(),mount=new ChaseMount()
  const previous=new Quaternion(),eye=new Vector3(),gate=climbs[2],dt=1/rate
  const p={ridge:gate.index+1,climb:crest-500,v:turn==='slow-flick'?6:48,nitro:0,strut:0,roll:0}
  const g={time:0,city:true,player:p,ground:{side:0}}
  let maxAngle=0,maxTravel=0,maxOffset=0,maxFov=0,oldFov=0,oldOffset=0
  for(let i=0;i<=rate*4;i++){
    const u=i*dt
    p.climb+=p.v*dt
    const road=sampleRoad(gate,p.climb,{}),az=Math.atan2(road.fx,-road.fz)
    const spin=turn==='dry-turn'?Math.min(Math.PI,Math.max(0,u-.4)*1.6):Math.max(0,u-.4)*2.6
    p.heading=turn==='dry-turn'?angle(az+spin):az
    p.azimuth=angle(az+spin);p.slip=angle(p.azimuth-p.heading)
    p.x=road.x;p.z=road.z;p.airborne=turn==='flight'&&u>.4&&u<3.6;p.airY=p.airborne?.6:0
    p.mx=p.v*Math.sin(p.heading);p.mz=-p.v*Math.cos(p.heading);g.time+=dt
    const guide=cityChaseBearing(p,p.azimuth-.44*Math.sin(p.slip))
    mount.update(g,dt,guide,0,w,h)
    const sn=Math.sin(mount.yaw),cs=Math.cos(mount.yaw)
    const portrait=w<h,drive=Math.min(1,Math.max(0,(p.v-5)/48))
    const reach=(portrait?7.53:6.14)-.32*drive+mount.distance+mount.portraitReach
    c.fov=(portrait?64:53)+2.5*drive+mount.lens
    c.position.set(p.x-reach*sn,road.y+(portrait?2.78:2.32)-.28*drive+mount.height,p.z+reach*cs)
    c.lookAt(p.x+5*sn,road.y+.91,p.z-5*cs)
    const offset=pass(g,c,w,h,null,false,false,dt,1,0,i===0,true,0,'chase',mount)??0
    commitCityProjection(c,w,h,offset);c.updateMatrixWorld()
    if(u>.17){
      maxAngle=Math.max(maxAngle,previous.angleTo(c.quaternion)*180/Math.PI)
      maxTravel=Math.max(maxTravel,eye.distanceTo(c.position))
      maxOffset=Math.max(maxOffset,Math.abs(offset-oldOffset));maxFov=Math.max(maxFov,Math.abs(c.fov-oldFov))
    }
    eye.copy(c.position);previous.copy(c.quaternion);oldFov=c.fov;oldOffset=offset
  }
  return {maxAngle,maxTravel,maxOffset,maxFov}
}

for(const turn of ['flight','dry-turn','slow-flick'])test('Foxfire Steps: no pass camera cut during '+turn,t=>{
  for(const [w,h] of [[896,414],[390,844]])for(const hz of [20,30,60,120]){
    const {maxAngle,maxTravel,maxOffset,maxFov}=sample(turn,hz,w,h)
    if(hz===60)t.diagnostic(w+'×'+h+': peak '+maxAngle.toFixed(2)+'° and '+maxTravel.toFixed(2)+' m per frame')
    const note=turn+' '+w+'×'+h+' '+hz+' Hz'
    assert(maxAngle*hz<(turn==='dry-turn'?375:150),note+' eye snapped '+maxAngle+'°')
    assert(maxTravel*hz<155,note+' eye travelled '+maxTravel+' m')
    assert(maxOffset/h*hz<1.5,note+' principal point jumped')
    assert(Number.isFinite(maxFov)&&maxFov<6,note+' lens jumped '+maxFov)
  }
})
