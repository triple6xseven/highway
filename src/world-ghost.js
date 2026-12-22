// HWG1 is a visual trace, never a simulation or a source of scores. Network
// byte order. 32-byte version/finish card + 16 bytes per pose, at most 64 KiB.
// Pass coordinates are metres from the start line and right of the tangent.
// Street coordinates use the nearest periodic image of the city.
import {versions} from './physics/version.js'
import {isSharedPass,passCourseLayout,tougeLength,tougeVersion} from './mountain-contract.js'
import {cityScoring,cityVersion} from './city/record-format.js'
import {carAt} from './city/record-identity.js'
import {wrap,half} from './city/grid.js'
import {forecasts,isMountainBoard,uphillBoard} from './pass-standings.js'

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
function coordinate(v,i,x){
  const n=Math.round(x*100)
  v.setInt8(i,n>>16)
  v.setUint16(i+1,n)
}

export function storePose(view,i,x,z,height,yaw,pitch,p,cut=false){
  coordinate(view,i,x)
  coordinate(view,i+3,z)
  view.setInt16(i+6,clip(height*100,32767))
  view.setInt16(i+8,Math.round(angle(yaw)*32767/Math.PI))
  view.setUint16(i+10,clip(p.v*100,65535))
  view.setInt8(i+12,clip(pitch*96,127))
  // Keep the published HWG1 units. A full-turn live pose is clipped to
  // this visual format's existing range; old recordings decode unchanged.
  view.setInt8(i+13,clip((p.roll+(p.bank||0)+(p.tumbleRoll||0))*96,127))
  view.setInt8(i+14,clip((p.dynamics?.wheelAngle??p.steer)*128,127))
  view.setUint8(i+15,(cut?128:0)|(p.nitro>.1?64:0)|clip(p.brake*63,63))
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
function readGhostTape(buffer,kind,index,leader,local,worldLayout){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>ghostMax||!leader)return null
  const n=(buffer.byteLength-ghostHeader)/poseSize
  if(!Number.isInteger(n)||n<2)return null
  const v=new DataView(buffer),mountain=isMountainBoard(kind)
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
  let x=0,z=0
  for(let i=ghostHeader;i<v.byteLength;i+=poseSize){
    const a=cm(v,i),b=cm(v,i+3)
    const limit=step*.19+2.5
    if(v.getUint16(i+10)>18000||Math.abs(v.getInt16(i+6))>30000)return null
    if(mountain){
      if(a<0||a>tougeLength||Math.abs(b)>18||i===ghostHeader&&a!==0||
        i+poseSize===v.byteLength&&a!==tougeLength||i>ghostHeader&&Math.abs(a-x)>limit)return null
    }else if(Math.max(Math.abs(a),Math.abs(b))>half+.01||
        i>ghostHeader&&Math.hypot(wrap(a-x),wrap(b-z))>limit)return null
    x=a;z=b
  }
  // Several render frames usually lie between the same two recorded poses.
  // Cache only their wrapped yaw span; seeking to any other knot invalidates it.
  let headingFrame=-1,yaw,turn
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
    out.b=mountain?r+(right-r)*u:wrap(r+wrap(right-r)*u)
    if(frame!==headingFrame){
      headingFrame=frame
      yaw=v.getInt16(a+8)*Math.PI/32767
      turn=angle(v.getInt16(b+8)*Math.PI/32767-yaw)
    }
    out.yaw=yaw+turn*u
    out.height=(v.getInt16(a+6)*(1-u)+v.getInt16(b+6)*u)*.01
    out.v=(v.getUint16(a+10)*(1-u)+v.getUint16(b+10)*u)*.01
    out.airPitch=(v.getInt8(a+12)*(1-u)+v.getInt8(b+12)*u)/96
    out.roll=(v.getInt8(a+13)*(1-u)+v.getInt8(b+13)*u)/96
    out.steer=(v.getInt8(a+14)*(1-u)+v.getInt8(b+14)*u)/128
    const flags=v.getUint8((u<.5?a:b)+15)
    out.brake=(flags&63)/63
    out.nitro=(flags>>6)&1
    out.variant=variant
    return out
  }
  // Presentation can derive motion without treating a recovery as a slide.
  // This is the existing flag byte, not another tape field or version.
  const cutAt=frame=>frame>0&&frame<n&&!!(v.getUint8(ghostHeader+frame*poseSize+15)&128)
  return {sample,cutAt,step,kind,mountain,index,variant,weather,duration,points,direction:uphillBoard(kind)?-1:1,leader}
}
