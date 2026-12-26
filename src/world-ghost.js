import {recoveryLifetime} from './recovery-pulse.js'
// HWG1 is a visual trace, never a simulation or a source of scores. Network
// byte order. 32-byte version/finish card + 16 bytes per pose, at most 64 KiB.
// Pass coordinates are metres from the start line and right of the tangent.
// Street coordinates use the nearest periodic image of the city.
import {taggedAttitude,taggedRecovery,taggedYaw,writeAttitude,readAttitude} from './recorded-attitude.js'
import {versions} from './physics/version.js'
import {mountainRoute,isSharedPass,passCourseLayout,tougeLength,tougeVersion} from './mountain-contract.js'
import {cityScoring,cityVersion} from './city/record-format.js'
import {carAt} from './city/record-identity.js'
import {wrap,half} from './city/grid.js'
import {forecasts,isMountainBoard,uphillBoard} from './pass-standings.js'
import {eclipseIndex,eclipseBranchCenter,eclipseBranchBounds,eclipseCorridorBounds,eclipseSeparated} from './course-design/eclipse-cathedral-contract.js'

export const ghostHeader=32,poseSize=16,poseLimit=4001
export const ghostMax=ghostHeader+poseLimit*poseSize
const magic=0x48574731
const localMark=0x4c,worldLayoutMark=0x47
const kinds=['descent1','ascent1','radar','pulse','slalom','drift','jump','flow','daily',
  'descent2','ascent2','ridgeDown2','ridgeUp2']
const presets=['sport','pro','adrenaline','downhill']
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const clip=(v,k)=>Math.max(-k,Math.min(k,Math.round(v||0)))
const cm=(v,i)=>((v.getInt8(i)<<16)+v.getUint16(i+1))*.01
// Shape-preserving Hermite slope, in radians/ms. Neighbours in the
// opposite direction meet at rest; a recorded corner is never overshot.
function joinSlope(left,right,hLeft,hRight){
  if(left*right<=0)return 0
  const w1=2*hRight+hLeft,w2=2*hLeft+hRight
  return (w1+w2)/(w1/left+w2/right)
}
function coordinate(v,i,x){
  const n=Math.round(x*100)
  v.setInt8(i,n>>16)
  v.setUint16(i+1,n)
}

export function storePose(view,i,x,z,height,yaw,pitch,p,cut=false,chassis=false){
  coordinate(view,i,x)
  coordinate(view,i+3,z)
  view.setInt16(i+6,clip(height*100,32767))
  view.setInt16(i+8,Math.round(angle(yaw)*32767/Math.PI))
  view.setUint16(i+10,clip(p.v*100,65535))
  view.setInt8(i+12,clip(pitch*96,127))
  // Readers and callers without the optical tag keep the old clipped pose.
  const baseRoll=p.roll+(p.bank||0)
  view.setInt8(i+13,clip((baseRoll+(p.tumbleRoll||0))*96,127))
  view.setInt8(i+14,clip((p.dynamics?.wheelAngle??p.steer)*128,127))
  view.setUint8(i+15,(cut?128:0)|(p.nitro>.1?64:0)|clip(p.brake*63,63))
  return chassis&&(p.tumbleRoll||p.tumblePitch)?writeAttitude(view,i,p,pitch||0,baseRoll||0):0
}

export function stampTape(bytes,{kind,index,variant,duration,step,points,weather,handling,local=false}){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  v.setUint32(0,magic)
  v.setUint8(4,kinds.indexOf(kind))
  v.setUint8(5,index??255)
  v.setUint8(6,variant)
  v.setUint8(7,presets.indexOf(handling))
  v.setUint32(8,duration)
  v.setUint32(12,points)
  v.setUint16(16,step)
  v.setUint8(18,forecasts.indexOf(weather))
  v.setUint8(19,index==null?cityVersion:tougeVersion)
  v.setUint8(20,versions.physics)
  v.setUint8(21,index==null?cityScoring:versions.scoring)
  v.setUint8(22,versions.profiles)
  v.setUint8(23,versions.conditions)
  const layout=passCourseLayout(kind,index)
  // Ordinary old shared boards keep their original, untagged HWG1 bytes.
  const mark=layout?(local?localMark:!isSharedPass(index)?worldLayoutMark:0):0
  v.setUint8(24,mark)
  v.setUint8(25,mark?layout:0)
  return bytes
}

// Clone before calling this on a finish that may also go to the server.
// A local tape names its physical layout explicitly without changing the
// byte format, eligibility or version of any public scores or recordings.
export function markLocalPassTape(bytes,kind,index){
  const layout=passCourseLayout(kind,index)
  if(!layout||!(bytes instanceof Uint8Array)||bytes.byteLength<ghostHeader)return false
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  // A native City film and standalone film may use the same route index
  // and layout. Never relabel one kind as the other.
  if(v.getUint8(4)!==kinds.indexOf(kind))return false
  // Rebuilt numbered layouts already have a source layout mark. An old
  // world/personal film cannot be relabelled as a new physical ride.
  if(mountainRoute(index)?.previousLayout>1&&
    (v.getUint8(5)!==index||v.getUint8(25)!==layout||![worldLayoutMark,localMark].includes(v.getUint8(24))))return false
  v.setUint8(24,localMark)
  v.setUint8(25,layout)
  return true
}

// The worker and viewer check the same bounded wire format against the
// *current* winning row. A valid envelope is not proof of an honest drive.
export function readTape(buffer,kind,index,leader,layout){
  return readGhostTape(buffer,kind,index,leader,false,layout)
}

export function readLocalPassTape(buffer,kind,index,leader){
  return readGhostTape(buffer,kind,index,leader,true)
}
// Only the practice-pack loader lends immutable storage for a session. Keep
// all offsets (including the reader's interpolation/cut checks) clip-relative.
export function readPracticeSlot(pack,start,end,kind,index,leader,local){
  return readGhostTape(pack,kind,index,leader,local,undefined,start,end)
}
function readGhostTape(buffer,kind,index,leader,local,worldLayout,start=0,end=buffer?.byteLength){
  if(!(buffer instanceof ArrayBuffer)||!leader||!Number.isInteger(start)||!Number.isInteger(end)||
    start<0||end>buffer.byteLength)return null
  const length=end-start,n=(length-ghostHeader)/poseSize
  if(length>ghostMax||!Number.isInteger(n)||n<2)return null
  const v=new DataView(buffer,start,length),mountain=isMountainBoard(kind)
  const variant=v.getUint8(6),duration=v.getUint32(8),step=v.getUint16(16)
  const points=v.getUint32(12),weather=forecasts[v.getUint8(18)]
  const scoped=worldLayout!==undefined,mark=v.getUint8(24)
  if(local||scoped){
    const layout=passCourseLayout(kind,index)
    if(!layout||mark!==(local?localMark:worldLayoutMark)||v.getUint8(25)!==layout||
        scoped&&(worldLayout!==layout||isSharedPass(index)))return null
  }else if(mark===localMark||mark===worldLayoutMark)return null
  if(v.getUint32(0)!==magic||!kinds.includes(kind)||kinds[v.getUint8(4)]!==kind||
      (mountain?index!==v.getUint8(5)||!local&&!scoped&&!isSharedPass(index):v.getUint8(5)!==255)||
      v.getUint8(19)!==(mountain?tougeVersion:cityVersion)||v.getUint8(20)!==versions.physics||
      v.getUint8(21)!==(mountain?versions.scoring:cityScoring)||v.getUint8(22)!==versions.profiles||
      v.getUint8(23)!==versions.conditions||!weather||leader.weather!==weather||
      !leader.car||carAt(variant)!==leader.car||!leader.handling||presets[v.getUint8(7)]!==leader.handling||
      points!==(mountain?leader.drift:leader.value)||!duration||duration>(mountain?1800000:120000)||
      (mountain?duration!==leader.time:['daily','pulse','slalom'].includes(kind)&&duration!==points)||
      ![50,100,200,400,800].includes(step)||n!==1+Math.ceil(duration/step))return null
  const tagged=taggedAttitude(v),halo=taggedRecovery(v)
  const cathedral=mountain&&index===eclipseIndex&&passCourseLayout(kind,index)===3
  const station=uphillBoard(kind)?a=>tougeLength-a:a=>a
  const branch={}
  // Centimetre coordinates and the station-derived corridor edges can
  // differ by a rounding unit. No multi-metre shoulder/gap allowance.
  const rounding=.035
  let x=0,z=0,priorLane=0,priorSplit=false
  for(let i=ghostHeader;i<v.byteLength;i+=poseSize){
    const a=cm(v,i),b=cm(v,i+3)
    if(tagged){
      const f=v.getUint8(i+9)
      if((f&3)===2||(f&12)===8||(f&3)&&v.getInt8(i+13)===-128||(f&12)&&v.getInt8(i+12)===-128)return null // no hemisphere without an active axis
    }
    const limit=step*.19+2.5
    if(v.getUint16(i+10)>18000||Math.abs(v.getInt16(i+6))>30000)return null
    if(mountain){
      if(a<0||a>tougeLength||i===ghostHeader&&a!==0||
        i+poseSize===v.byteLength&&a!==tougeLength||i>ghostHeader&&Math.abs(a-x)>limit)return null
      if(cathedral){
        const s=station(a),split=eclipseSeparated(s)
        const {min,max,lane}=eclipseCorridorBounds(s,b,branch)
        if(b<min-rounding||b>max+rounding)return null
        // At most one split span can be sampled per knot pair under the
        // existing longitudinal displacement bound. Don't interpolate a
        // non-recovery teleport across two already-separate roads.
        if(split&&priorSplit&&lane!==priorLane&&!(v.getUint8(i+15)&128))return null
        priorLane=lane;priorSplit=split
      }else if(Math.abs(b)>18)return null
    }else if(Math.max(Math.abs(a),Math.abs(b))>half+.01||
        i>ghostHeader&&Math.hypot(wrap(a-x),wrap(b-z))>limit)return null
    x=a;z=b
  }
  // Bundled and decimated films can have 200 ms between samples. Show
  // their recorded headings with a continuous angular velocity. Keep the
  // shortest arc, observed extrema and every exact knot; never look
  // through a recovery. Seek/late acquisition has no frame history.
  const heading=tagged?i=>taggedYaw(v,i):i=>v.getInt16(i+8)*Math.PI/32767
  let headingFrame=-1,yaw,turn,leftBend,rightBend
  function smoothHeading(frame,a,b,f){
    // Prefix/distance work reads whole knots: never build a curve for that.
    if(!f)return heading(a)
    if(f===1)return heading(b)
    if(frame!==headingFrame){
      headingFrame=frame
      yaw=heading(a)
      const next=heading(b),span=Math.min(step,duration-frame*step)
      turn=angle(next-yaw)
      const rate=turn/span
      let left=turn,right=turn
      if(frame>0){
        left=v.getUint8(a+15)&128?0:
          span*joinSlope(angle(yaw-heading(a-poseSize))/step,rate,step,span)
      }
      if(frame+2<n){
        const c=b+poseSize,h=Math.min(step,duration-(frame+1)*step)
        right=v.getUint8(c+15)&128?0:
          span*joinSlope(rate,angle(heading(c)-next)/h,span,h)
      }
      leftBend=left-turn;rightBend=turn-right
    }
    return yaw+f*(turn+(1-f)*(leftBend*(1-f)+rightBend*f))
  }
  function filmLane(s,x){
    if(eclipseSeparated(s))return eclipseCorridorBounds(s,x,branch).lane
    // At a split approached during a recorded recovery choose the strip
    // nearest the actual saved pose, rather than always jumping to centre.
    let lane=0,distance=Infinity
    for(let i=-1;i<=1;i++){
      const d=Math.abs(x-eclipseBranchCenter(s,i))
      if(d<distance){distance=d;lane=i}
    }
    return lane
  }
  function lateral(a,b,from,to,position,u,cut){
    const sa=station(a),sb=station(b),s=station(position)
    if(u===1)return to
    if(!u&&sa===s)return from
    const splitA=eclipseSeparated(sa),splitB=eclipseSeparated(sb),split=eclipseSeparated(s)
    let lane=0,value=from+(to-from)*u
    if(splitA||splitB||split){
      lane=splitA||cut?filmLane(sa,from):splitB?filmLane(sb,to):filmLane(sa,from)
      // Interpolate offsets on the curved, moving branch rather than
      // drawing a straight chord across its canyon at 400/800 ms steps.
      const offsetA=from-eclipseBranchCenter(sa,lane)
      const offsetB=cut?offsetA:to-eclipseBranchCenter(sb,lane)
      value=eclipseBranchCenter(s,lane)+offsetA+(offsetB-offsetA)*u
    }
    const bounds=split?eclipseBranchBounds(s,lane,branch):eclipseCorridorBounds(s,value,branch)
    return Math.max(bounds.min,Math.min(bounds.max,value))
  }
  function sample(ms,out,station,reach){
    const t=Math.max(0,Math.min(duration,ms))
    const frame=Math.min(n-2,Math.floor(t/step))
    const a=ghostHeader+frame*poseSize,b=a+poseSize
    const f=t===duration?1:(t-frame*step)/Math.min(step,duration-frame*step)
    const u=v.getUint8(b+15)&128&&f<1?0:f
    const l=cm(v,a),left=cm(v,b)
    const position=mountain?l+(left-l)*f:wrap(l+wrap(left-l)*u)
    // Moving pass rivals need only this station to reject a distant line.
    // Watch/replay has no range, and lateral teleport cuts do not cut station.
    if(mountain&&reach!==undefined&&Math.abs(position-station)>reach)return
    out.a=position
    const r=cm(v,a+3),right=cm(v,b+3)
    out.b=cathedral?lateral(l,left,r,right,position,u,!!(v.getUint8(b+15)&128)):
      mountain?r+(right-r)*u:wrap(r+wrap(right-r)*u)
    out.yaw=smoothHeading(frame,a,b,u)
    out.height=(v.getInt16(a+6)*(1-u)+v.getInt16(b+6)*u)*.01
    out.v=(v.getUint16(a+10)*(1-u)+v.getUint16(b+10)*u)*.01
    if(tagged)readAttitude(v,a,b,u,out)
    else{
      out.airPitch=(v.getInt8(a+12)*(1-u)+v.getInt8(b+12)*u)/96
      out.roll=(v.getInt8(a+13)*(1-u)+v.getInt8(b+13)*u)/96
      // Same pass/renderer slot can follow a tagged film with an older one.
      if(out.tumblePitch)out.tumblePitch=0
      if(out.tumbleRoll)out.tumbleRoll=0
    }
    out.steer=(v.getInt8(a+14)*(1-u)+v.getInt8(b+14)*u)/128
    const flags=v.getUint8((u<.5?a:b)+15)
    // Position and effect share the playback clock: seek can enter the
    // middle of a pulse, pause freezes it, and sampling never fires events.
    out.recoveryFx=0
    if(halo){
      const knot=t===duration?n-1:frame,msLife=recoveryLifetime*1000
      for(let j=knot;j>=0;j--){
        const age=ms-Math.min(duration,j*step)
        if(age>=msLife)break
        if(age>=0&&(v.getUint8(ghostHeader+j*poseSize+15)&1)){
          out.recoveryFx=(msLife-age)*.001;break
        }
      }
    }
    out.brake=halo?(flags&62)/62:(flags&63)/63
    out.nitro=(flags>>6)&1
    out.variant=variant
    return out
  }
  // Presentation can derive motion without treating a recovery as a slide.
  // This is the existing flag byte, not another tape field or version.
  const cutAt=frame=>frame>0&&frame<n&&!!(v.getUint8(ghostHeader+frame*poseSize+15)&128)
  return {sample,cutAt,step,kind,mountain,index,variant,weather,duration,points,direction:uphillBoard(kind)?-1:1,leader}
}
