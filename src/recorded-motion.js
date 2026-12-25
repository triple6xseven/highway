import {cityPose} from './leader-recorder.js'
import {tougeCourse} from './touge-track.js'
import {angle,wrap} from './city/atlas.js'
import {getSetup} from './physics/profiles.js'
import {foldSlip} from './observed-drift.js'
import {passTable} from './pass-standings.js'

const tau=2*Math.PI
const cache=new WeakMap()

export function recordedCourse(tape){
  if(tape.kind===passTable(tape.direction,false))
    return tougeCourse(tape.direction,tape.index)
}

// HWG1 stores the actual trajectory, independent body yaw, and measured
// wheel angle. Neither lock-up nor wheelspin is in this format. Estimate
// rolling from velocity projected along each axle, never from a cosmetic
// drift slider or by forcing wheel movement to match the run's progress.
export function recordedMotion(tape){
  let motion=cache.get(tape.sample)
  if(motion)return motion
  const course=recordedCourse(tape),step=tape.step,duration=tape.duration
  const {wheelbase,frontWeight,radius}=getSetup(tape.variant)
  const front=wheelbase*(1-frontWeight),last=Math.ceil(duration/step)
  // Prefix data grows only as far as the furthest watched knot. Playback
  // speed, browser cadence, and seeks cannot change the wheel phase.
  const prefix=new Float32Array((last+1)*3),cuts=new Uint16Array(last+1)
  const window=[{i:-1},{i:-1},{i:-1}]
  let made=0,arrivalEnd=-1,a={},b={}
  function pose(ms,out){
    if(!course)return cityPose(tape,ms,out)
    tape.sample(ms,out)
    out.s=out.a
    const station=course.station(out.s),direction=course.direction
    course.point(station,direction*out.b,out)
    out.altitude=out.y+out.height
    out.azimuth=angle(course.heading(out.s)+out.yaw)
    return out
  }
  function measure(i,catching=false){
    const out=window[i%window.length]
    if(out.i===i)return out
    out.i=i
    if(tape.cutAt(i+1)){
      out.vx=out.vz=out.vertical=out.turn=out.front=out.rear=out.length=out.side=out.observedDrift=0
      return out
    }
    const start=i*step,end=Math.min(duration,start+step),seconds=(end-start)*.001
    if(catching){
      // A late download or seek walks many complete intervals in one draw.
      // Reuse an endpoint only within that walk, not across cuts or seeks.
      if(arrivalEnd===i){const prev=a;a=b;b=prev}
      else pose(start,a)
      pose(end,b)
      arrivalEnd=i+1
    }else{pose(start,a);pose(end,b)}
    const dx=course?b.x-a.x:wrap(b.x-a.x),dz=course?b.z-a.z:wrap(b.z-a.z)
    const turn=angle(b.azimuth-a.azimuth),body=a.azimuth+.5*turn,steer=(a.steer+b.steer)*.5
    const longitudinal=dx*Math.sin(body)-dz*Math.cos(body),side=dx*Math.cos(body)+dz*Math.sin(body)
    out.vx=dx/seconds
    out.vz=dz/seconds
    out.vertical=(b.altitude-a.altitude)/seconds
    out.turn=turn/seconds
    out.front=longitudinal*Math.cos(steer)+(side+front*turn)*Math.sin(steer)
    out.rear=longitudinal
    out.length=Math.hypot(dx,dz)
    // Prefix walks on late acquisition need only wheel/distance totals.
    // Resolve the optical angle lazily for the displayed segment instead.
    out.side=side;out.observedDrift=undefined
    return out
  }
  function complete(through){
    // Within a moving replay this loop normally advances just one interval.
    const catching=through-made>window.length
    if(catching)arrivalEnd=-1
    while(made<through){
      const offset=made*3
      const segment=measure(made,catching)
      prefix[offset+3]=prefix[offset]+segment.front
      prefix[offset+4]=prefix[offset+1]+segment.rear
      prefix[offset+5]=prefix[offset+2]+segment.length
      cuts[made+1]=cuts[made]+tape.cutAt(made+1)
      made++
    }
  }
  function sample(ms,out,rack=out.rack){
    const t=Math.max(0,Math.min(ms,duration)),i=Math.min(last-1,Math.floor(t/step))
    const offset=i*3,span=Math.min(step,duration-i*step),f=(t-i*step)/span
    complete(i)
    const segment=measure(i)
    const broken=tape.cutAt(i+1)
    // Blend nearby derivatives, not any recorded position/body yaw. Never
    // estimate a tyre slip angle using the displacement of a teleport.
    let other=segment
    if(!broken&&f<.5&&i>0&&!tape.cutAt(i))other=measure(i-1)
    if(!broken&&f>=.5&&i+1<last&&!tape.cutAt(i+2))other=measure(i+1)
    const w=broken?0:Math.abs(f-.5)
    let vx=segment.vx+(other.vx-segment.vx)*w
    let vz=segment.vz+(other.vz-segment.vz)*w
    if(t>=duration||ms<0)vx=vz=0
    const speed=Math.hypot(vx,vz)
    const tangent=course?.heading(out.a)??0,body=course?angle(tangent+out.yaw):out.azimuth
    const heading=speed>.3?Math.atan2(vx,-vz):body
    const skid=angle(body-heading)
    const reverse=Math.abs(skid)>Math.PI*.65
    out.heading=course?angle(heading-tangent):heading
    out.slip=reverse?angle(skid-Math.sign(skid)*Math.PI):skid
    // A chord across a normal curve is not itself a drift. Require the
    // segment's measured mean body direction and the local interpolated
    // direction to agree on the sign and magnitude of actual lateral slip.
    const ordinary=foldSlip(skid),observed=segment.observedDrift??=(foldSlip(Math.atan2(-segment.side,segment.rear)))
    out.observedDrift=!broken&&t<duration&&ms>=0&&ordinary*observed>0?
      Math.sign(ordinary)*Math.min(Math.abs(ordinary),Math.abs(observed)):0
    out.reverse=reverse
    out.mx=vx;out.mz=vz
    out.longitudinal=vx*Math.sin(body)-vz*Math.cos(body)
    out.lateral=vx*Math.cos(body)+vz*Math.sin(body)
    out.yawRate=t<duration?segment.turn+(other.turn-segment.turn)*w:0
    out.airV=t<duration?segment.vertical+(other.vertical-segment.vertical)*w:0
    out.distance=prefix[offset+2]+segment.length*f
    out.cuts=cuts[i]+(broken&&f===1?1:0)
    rack.angle=out.steer
    rack.frontSpin=(prefix[offset]+segment.front*f)/radius%tau
    rack.rearSpin=(prefix[offset+1]+segment.rear*f)/radius%tau
    return out
  }
  motion={course,pose,sample}
  cache.set(tape.sample,motion)
  return motion
}
