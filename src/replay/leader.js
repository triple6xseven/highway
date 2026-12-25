import {City,floorAt} from '../city/drive.js'
import {angle,mapDistrict,elevation} from '../city/atlas.js'
import {ridgeOf} from '../city/climbs.js'
import {setWeather,stepWeather} from '../conditions.js'
import {getSetup} from '../physics/profiles.js'
import {recordedMotion} from '../recorded-motion.js'

// A private camera scene. Never step the city or a race, tick judges, send
// game inputs or fill the local replay ring. The film owns the recorded
// model and route regardless of what the live player's Garage is showing.
export function leaderReplay(trace){
  const motion=recordedMotion(trace),course=motion.course
  const scene=course?{
    city:false,course,setup:getSetup(trace.variant),seed:1,time:0,bots:[],traffic:[],ramps:[],
    player:{variant:trace.variant,alive:true,dynamics:{},landings:0,pitch:0},warps:0
  }:new City(1,trace.variant,trace.leader.handling)
  const p=scene.player,d=p.dynamics
  p.recordedRack={}
  scene.worldReplay=true
  scene.recordedAppearance=trace.appearance??null
  scene.cinematic=true
  scene.anchor={}
  scene.controls={}
  scene.flow=0
  setWeather(scene,trace.weather)
  let cuts=-1
  function read(time,cut){
    const ms=time*1000
    scene.time=scene.presentAt=time
    stepWeather(scene)
    motion.pose(ms,p)
    motion.sample(ms,p,p.recordedRack)
    if(cut||p.cuts!==cuts)scene.warps++
    cuts=p.cuts
    if(course){
      p.x=p.b
      p.airY=Math.max(0,p.height)
      p.s=p.a
      p.grade=Math.atan(course.grade(p.s))
    }else{
      p.s=trace.mountain?p.a:p.distance
      p.yaw=p.azimuth
      if(p.tumbleRoll||p.tumblePitch){
        // Watch owns a private City which never steps its tyre/ground
        // solver. Do not reuse the spawn tile's normal under a filmed car.
        if(trace.mountain){
          scene.ground.gx=p.fx*p.grade;scene.ground.gz=p.fz*p.grade
        }else{
          floorAt(p.x,p.z,p.altitude,scene.ground)
          p.airY=Math.max(0,p.altitude-scene.ground.y)
        }
      }else if(!trace.mountain)p.airY=Math.max(0,p.altitude-elevation(p.x,p.z))
      p.grade=p.airPitch
      scene.district=ridgeOf(p)?.zone??mapDistrict(p.x,p.z)
      scene.trafficFlow.clock=time
    }
    p.vx=p.lateral
    p.airborne=p.airY>.16
    p.adrenaline=trace.leader.handling==='adrenaline'
    const {gears,finalDrive,idle,redline,radius}=scene.setup
    const engine=Math.abs(p.longitudinal)*finalDrive/radius*30/Math.PI
    p.gear=1
    while(p.gear<gears.length&&engine*gears[p.gear-1]>.95*redline)p.gear++
    p.rpm=Math.max(idle,Math.min(redline,engine*gears[p.gear-1]))
    d.wheelAngle=p.steer
    d.yawRate=p.yawRate
    d.longitudinal=p.longitudinal
    d.lateral=p.lateral
    const site=motion.pose(Math.floor(time/2)*2000+1000,scene.anchor)
    site.s=trace.mountain?site.a:p.s
    return scene
  }
  return {scene,read,duration:trace.duration/1000,marks:()=>[],trace}
}
