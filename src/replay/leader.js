import {City} from '../city/drive.js'
import {cityPose} from '../leader-recorder.js'
import {wrap,angle,mapDistrict,elevation} from '../city/atlas.js'
import {ridgeOf} from '../city/climbs.js'
import {setWeather,stepWeather} from '../conditions.js'

// A private camera scene. Never step the city, emit game inputs, tick judges
// or fill the local replay ring. Only the leader's path is recorded. Rebuild
// presentation details such as wheel spin and engine rpm from the path.
export function leaderReplay(trace){
  const scene=new City(1,trace.variant,trace.leader.handling)
  const p=scene.player,before={},after={}
  scene.cinematic=true
  scene.anchor={}
  scene.controls={}
  scene.flow=0
  setWeather(scene,trace.weather)
  function read(time,cut){
    const ms=time*1000
    if(cut)scene.warps++
    scene.time=scene.presentAt=time
    stepWeather(scene)
    cityPose(trace,ms,p)
    cityPose(trace,ms-33,before)
    cityPose(trace,ms+33,after)
    const dx=wrap(after.x-before.x),dz=wrap(after.z-before.z)
    const scale=1000/(Math.min(trace.duration,ms+33)-Math.max(0,ms-33))
    p.s=trace.mountain?p.a:time*22
    p.mx=dx*scale;p.mz=dz*scale
    p.heading=p.v>1?Math.atan2(dx,-dz):p.azimuth
    p.slip=angle(p.azimuth-p.heading)
    p.yaw=p.azimuth
    p.reverse=Math.abs(p.slip)>Math.PI*.65
    p.grade=p.airPitch
    p.airV=(after.altitude-before.altitude)*scale
    if(!trace.mountain)p.airY=Math.max(0,p.altitude-elevation(p.x,p.z))
    p.airborne=p.airY>.16
    p.gear=Math.min(6,1+Math.floor(p.v/12.5))
    p.rpm=Math.min(8000,950+p.v*470/(1+(p.gear-1)*.84))
    p.dynamics.wheelAngle=p.steer
    p.dynamics.yawRate=angle(after.azimuth-before.azimuth)*scale
    p.dynamics.longitudinal=p.v*Math.cos(p.slip)
    p.dynamics.lateral=-p.v*Math.sin(p.slip)
    p.dynamics.frontWheel=p.dynamics.rearWheel=p.reverse?-p.v:p.v
    scene.district=ridgeOf(p)?.zone??mapDistrict(p.x,p.z)
    scene.trafficFlow.clock=time
    const site=cityPose(trace,Math.floor(time/2)*2000+1000,scene.anchor)
    site.s=trace.mountain?site.a:Math.floor(time/2)*44+22
    return scene
  }
  return {scene,read,duration:trace.duration/1000,marks:()=>[],trace}
}
