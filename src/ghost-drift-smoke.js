import {Vector3,MathUtils} from 'three'
import {wrap} from './city/grid.js'
import {tyreContactFX} from './tyre-contact-fx.js'
import {makeTyreSmoke,setTyreSmokeVolume} from './skid.js'
import {uploadPrefix} from './buffer-prefix.js'
import {directionSlip} from './observed-drift.js'

// A direction of travel, not steering or a leaderboard category, is the
// evidence for tyre slip. A reversing car isn't necessarily sliding.
const smooth=MathUtils.smoothstep
export function ghostDriftStrength(p,onRoad=false){
  if(!p||p.alive===false||p.airY>.05||p.impact>.18||!tyreContactFX(p))return 0
  // Road films decode missing City-only mx/mz fields as zero. A City
  // stationary vehicle must instead use its actual world motion.
  const speed=!onRoad&&Number.isFinite(p.mx)&&Number.isFinite(p.mz)?Math.hypot(p.mx,p.mz):Math.hypot(p.v||0,p.vx||0)
  const observed=p.observedDrift??p.slip
  if(!Number.isFinite(observed)||!Number.isFinite(speed))return 0
  const slip=Math.abs(directionSlip(observed,0))
  const sideways=speed*Math.sin(slip)
  // Ordinary lane changes/turn-in, wheel lock, standing still and unobserved
  // packet fields cannot create an optically convincing drift plume.
  return smooth(slip,.15,.48)*smooth(speed,4,14)*smooth(sideways,1.8,5.4)
}
export function liveGhostSmoking(peer,now){
  return !!(peer?.previous&&!peer.previous.done&&!peer.away&&
    Number.isFinite(peer.lastReceived)&&now-peer.lastReceived>=0&&now-peer.lastReceived<=570)
}

// 12 births x two rear tyres. The oldest puffs fade in <0.52 s; compact
// devices render at most twelve quads. No trail can survive a hidden car,
// source/scene change, warp or discontinuous replay time.
export const ghostSmokeRows=12,ghostSmokeCapacity=2*ghostSmokeRows
const life=.51,birthEvery=48
function row(){return {s:0,x:0,z:0,y:0,yaw:0,grade:0,bank:0,slip:0,amount:0,stamp:-Infinity,
  a:{},b:{},c:{}}}
const variation=Array.from({length:ghostSmokeCapacity},(_,i)=>{
  const phase=i*2.39
  return {phase,sin:Math.sin(phase),cos:Math.cos(phase),tone:.5+.48*Math.sin(phase*3.81)}
})
export function createGhostDriftSmoke(at=null,pcEffects=null,pcLit=null,sun=null){
  let mesh,scene,owner,cut,road,clock=-Infinity,lastBirth=-Infinity,first=0,used=0,wasDrifting=false
  // Allocated once per renderer slot, only once it sees a genuine slide.
  let rows,base,forward,right,sideways
  function retire(){
    if(mesh){mesh.visible=false;mesh.geometry.instanceCount=0;mesh.removeFromParent()}
    if(used&&rows)for(const h of rows){h.a.course=h.b.course=h.c.course=null}
    scene=owner=undefined
    clock=lastBirth=-Infinity
    first=used=0;wasDrifting=false
  }
  function dispose(){
    retire()
    if(mesh){mesh.geometry.dispose();mesh.material.dispose();mesh=null}
    rows=base=forward=right=sideways=null
  }
  function prepare(){
    if(mesh)return
    mesh=makeTyreSmoke(ghostSmokeCapacity)
    mesh.name='recorded tyre smoke'
    rows=Array.from({length:ghostSmokeRows},row)
    base=new Vector3();forward=new Vector3();right=new Vector3();sideways=new Vector3()
  }
  function birth(p,now,amount){
    const h=rows[first]
    h.s=p.s;h.x=p.x;h.z=p.z;h.y=p.altitude
    h.yaw=road?p.yaw:p.azimuth??p.yaw
    h.grade=p.grade||0;h.bank=p.bank||0;h.slip=directionSlip(p.observedDrift??p.slip,0);h.amount=amount;h.stamp=now
    first=(first+1)%ghostSmokeRows;used=Math.min(ghostSmokeRows,used+1)
    lastBirth=now
  }
  function project(h,eye){
    if(road){
      // Preserve the emission's actual road anchor while the driver's
      // origin travels/rebases around bends and banked mountain courses.
      const point=at.history??at,d=h.s-eye.s
      point(d,h.x,base,h.a)
      point(d+.6,h.x,forward,h.b).sub(base).normalize()
      point(d,h.x+.3,right,h.c).sub(base).normalize()
    }else{
      base.set(eye.x+wrap(h.x-eye.x),h.y,eye.z+wrap(h.z-eye.z))
      forward.set(0,0,-1);right.set(1,0,0)
    }
  }
  function update(destination,p,eye,{time,source=p,epoch=0,onRoad=!!at,enabled=true,eco=false,reduced=false,opacity=1,wet=0}={}){
    const valid=enabled&&p&&eye&&destination&&Number.isFinite(time)&&Number.isFinite(opacity)&&opacity>.015&&
      (onRoad?at&&Number.isFinite(p.s)&&Number.isFinite(p.x)&&Number.isFinite(p.yaw)&&Number.isFinite(eye.s):
        Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.altitude)&&Number.isFinite(p.azimuth??p.yaw)&&Number.isFinite(eye.x)&&Number.isFinite(eye.z))
    if(!valid){retire();return 0}
    if(scene!==destination||owner!==source||cut!==epoch||road!==onRoad||time<clock||time-clock>250){
      retire();scene=destination;owner=source;cut=epoch;road=onRoad
    }
    const amount=ghostDriftStrength(p,onRoad)
    if(amount>.025){
      prepare()
      if(!wasDrifting||time-lastBirth>=birthEvery)birth(p,time,amount)
      wasDrifting=true
    }else wasDrifting=false
    clock=time
    if(!mesh||!used)return 0
    const {origin,params}=mesh.geometry.attributes
    let count=0
    // Oldest to newest for smooth transparent billboards. Do not retain
    // origin-space matrices or anything owned by a retired game/player.
    for(let i=used-1;i>=0;i--){
      const index=(first-1-i+ghostSmokeRows)%ghostSmokeRows,h=rows[index],age=(time-h.stamp)*.001
      if(age>=life||eco&&i%2)continue
      project(h,eye)
      const c=Math.cos(h.yaw),sn=Math.sin(h.yaw)
      for(let j=0;j<2;j++){
        const sign=j*2-1,along=-1.38,offset=sign*.865
        // The birth stays at the two rear contact patches, not the car's
        // centre or the front bumper. Wind rolls each plume away gently.
        const {phase,sin,cos,tone}=variation[2*index+j]
        const drift=age*(sign*.62+sin*.75-1.6*h.slip),rise=.19+age*(1.85+cos*.42)
        sideways.copy(base).addScaledVector(right,offset*c+along*sn+drift)
          .addScaledVector(forward,along*c-offset*sn-age*.52)
        if(!road)sideways.y+=offset*Math.tan(h.bank)+along*Math.tan(h.grade)
        const radius=(.39+age*2.52)*(.96+.15*sin)
        const alpha=h.amount*(1-smooth(age,.12,life))*Math.min(1,opacity)*(eco?.62:.43)*(reduced?.55:1)
        origin.setXYZW(count,sideways.x,sideways.y+rise,sideways.z,radius)
        params.setXYZW(count,phase+age*sign*2.1,alpha,j,tone)
        count++
      }
    }
    if(pcEffects)setTyreSmokeVolume(mesh,!!pcEffects.value&&!eco&&!reduced,!!pcLit?.value,sun)
    mesh.geometry.instanceCount=count
    if(!count){mesh.visible=false;mesh.removeFromParent();used=0;return 0}
    mesh.material.uniforms.wet.value=wet
    uploadPrefix(origin,count);uploadPrefix(params,count)
    mesh.visible=true
    if(mesh.parent!==destination){destination.add(mesh);mesh.updateMatrixWorld(true)}
    return count
  }
  return {update,retire,dispose}
}
