import {carAt} from '../../src/city/record-identity.js'
import {PassRecorder} from '../../src/leader-recorder.js'
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const row=(time)=>({name:'A driver',time,drift:1,car:carAt(1),handling:'sport',weather:'clear'})
export const poses=t=>t>=900&&t<=5000?{tumbleRoll:angle((t-900)*.0018),tumblePitch:angle((900-t)*.0025)}:
  {tumbleRoll:0,tumblePitch:0}
export function film(duration=60000,axes=poses,Recorder=PassRecorder,reuse){
  const recorder=reuse??new Recorder(),p={s:0,x:1,v:2400000/duration,roll:.06,bank:.04,airY:.3,
    airPitch:.06,steer:.12,yaw:.13,variant:1,brake:.1}
  const run={elapsed:0,distance:q=>q.s,index:3,city:false,direction:1,who:1,mode:'clear',preset:'sport',score:1}
  const g={player:p,warps:0}
  Object.assign(p,axes(0));recorder.start(g,run)
  for(let t=50;t<duration;t+=50){
    run.elapsed=t;p.s=2400*t/duration;Object.assign(p,axes(t))
    recorder.tick(g,run)
  }
  run.elapsed=duration;p.s=2400;Object.assign(p,axes(duration))
  return recorder.stop(g,run)
}

export function physicalCityTitle(City,floorAt,elevation,Street){
  const g=new City(101,0,'sport'),p=g.player,capture=new Street()
  // The actual City obstacle, clear of the starting pose. Do not prescribe
  // any angle, angular velocity or collision. The returned tape is cut from
  // the normal fixed-step recorder after contact has tipped the car over.
  const x=41.695,z=742.68,y=elevation(x,z)
  Object.assign(p,{x,z,altitude:y,azimuth:Math.PI/2,v:48,mx:48,mz:0})
  floorAt(x,z,y,g.ground)
  for(let n=0;n<1000;n++){
    g.step(1/120,{})
    capture.tick(g)
  }
  return {bytes:capture.finish(g,'jump',1900),player:p,hits:g.hits}
}
