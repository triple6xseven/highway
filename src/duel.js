import {putRecovery,takeRecovery,sampleRecovery} from './recovery-pulse.js'
// Every active road pair can make physical contact. Impact messages
// are separate from replaceable movement snapshots.
import {isSharedPass} from './mountain-contract.js'
import { alignWeather,skies } from './conditions.js'
import { predictLift } from './arcade-track.js'
import { RideContact } from './ride-contact.js'
import { courseLength } from './drift-track.js'
import { models,paints,rims } from './garage.js'

export const heroes=['ZXC','Manta','Shark']
const limit=(n,min,max)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):min
const choice=(n,list)=>Number.isInteger(n)&&n>=0&&n<list.length?n:0
import {driverFinish,plateText} from './plate.js'
import {nitroLook,readNitroLook} from './nitro-looks.js'
import {isPrint} from './vinyl-book.js'
import {kitValue} from './body-kit.js'
import {validCoat} from './paint.js'

export function profile(data){
  const plate=plateText(data?.plate)
  const look=data&&readNitroLook(Object.getOwnPropertyDescriptor(data,'nitroLook')?.value)
  const nick=typeof data?.nick==='string'?Array.from(data.nick.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,14).join(''):''
  return {nick:nick||'Driver',hero:choice(data?.hero,heroes),variant:choice(data?.variant,models),
    ...(isPrint(data?.ink)?{ink:data.ink}:{}),...(look?{nitroLook:look}:{}),
    ...(kitValue(data?.kit)?{kit:data.kit}:{}),...(validCoat(data?.coat)?{coat:data.coat}:{}),paint:choice(data?.paint,paints),rim:choice(data?.rim,rims),stripe:data?.stripe===true,...(plate?{plate}:{})}
}

// The garage intentionally keeps nitro separate from body/physics tuning.
// Only the selected car's normalized finish leaves the device, on introduction.
export function localDriverProfile(saved,nick=saved.nick,variant=saved.variant){
  return profile({...driverFinish(saved,variant),nick,hero:saved.hero,variant,nitroLook:nitroLook(saved,variant)})
}

export const mountainMode=n=>n===-3||n===-4
export const freeHandling=n=>n===-2||n===-5
export const driveOptions=n=>mountainMode(n)?['sport','pro','noobies']:n===-5?['sport','pro','noobies','downhill','adrenaline','personal']:freeHandling(n)?['classic','sport','pro','noobies','personal']:['classic','sport','pro','noobies']
export const driveLabel=id=>({classic:'Classic',sport:'Sport',pro:'Pro',noobies:'Noobies',adrenaline:'Adrenaline',downhill:'Downhill',personal:'Personal'})[id]??'Classic'

export function matchRules(data){
  const length=[1000,3000,0,-1,-2,-3,-4,-5].includes(data?.length)?data.length:1000
  const rules={abyss:data?.abyss==='crown'?'crown':data?.abyss===true,lives:data?.lives===1?1:3,
    traffic:data?.traffic!==false,length}
  if(data?.physics!==undefined){
    const choices=driveOptions(length)
    rules.physics=choices.includes(data.physics)?data.physics:choices[0]
  }
  if([-1,-2,-4,-5].includes(length)&&skies.includes(data?.weather)&&data.weather!=='clear')rules.weather=data.weather
  if(length===-2||length===-5)rules.collisions=true
  if(length===-5){rules.lives=1;rules.traffic=rules.abyss=false;rules.physics??='sport'}
  if(length===-3||length===-4){
    if(length===-4&&data.pass!==0&&isSharedPass(data.pass))rules.pass=data.pass
    rules.direction=data.direction===-1?-1:1
    rules.challenge=length===-4?data.challenge!==false:data.challenge===true
    rules.hostLead=data.hostLead!==false
    rules.traffic=false
    rules.lives=1
    rules.abyss=false
  }
  return rules
}
export const number=n=>Math.floor(n).toLocaleString('en-US')
export const metric=(n,drift)=>number(n)+(drift?' pts':' m')
const keys={s:[0,1e8],x:[-8,8],v:[0,140],vx:[-140,140],yaw:[-Math.PI,Math.PI],steer:[-1,1],
  strut:[-.14,.09],airY:[0,16],airPitch:[-.65,.65],pitch:[-.5,.5],roll:[-.6,.6],brake:[0,1],nitro:[0,1],
  invulnerable:[0,3],lives:[0,3],impact:[0,1],slip:[-Math.PI,Math.PI]}
const poseFields=Object.entries(keys)
const turnDelta=d=>Math.atan2(Math.sin(d),Math.cos(d))
export function pose(p,arcade=false){
  const o={}
  for(const [k,[min,max]] of poseFields)o[k]=Math.round(limit(p?.[k]??0,min,max)*1000)*.001
  if(p?.dynamics?.deflection!=null)o.strut=limit(p.dynamics.deflection,-.14,.09)
  // Only an active tumble needs an extra movement word; no change to
  // ordinary pose bounds or to contact authority.
  if(p?.tumbleRoll&&Number.isFinite(p.tumbleRoll))o.tumbleRoll=limit(Math.round(p.tumbleRoll*1000)*.001,-Math.PI,Math.PI)
  if(p?.tumblePitch&&Number.isFinite(p.tumblePitch))o.tumblePitch=limit(Math.round(p.tumblePitch*1000)*.001,-Math.PI,Math.PI)
  if(arcade){
    o.x=limit(p?.x,-15.1,15.1)
    if(p?.airborne===true&&Number.isFinite(p.airV)){
      o.airborne=true
      o.airV=limit(p.airV,-80,80)
      const gravity=p?.dynamics?.flightGravity??p.flightGravity
      if(Number.isFinite(gravity)&&gravity>0)o.flightGravity=limit(gravity,9.81,30)
    }
  }
  o.s=limit(p?.s,0,arcade?1e12:1e8)
  return o
}

export class Duel {
  constructor(id,rules,host,friend,goAt,send,onFinish,latency=()=>0){
    this.id=id
    this.rules=matchRules(rules)
    this.drift=this.rules.length===-1
    this.arcade=this.rules.length===-2
    this.latency=latency
    this.contact=new RideContact()
    this.host=host
    this.friend=friend
    this.goAt=goAt
    this.send=send
    this.onFinish=onFinish
    this.remote={...pose({v:this.arcade?0:this.drift?22:31.5,x:host?1.9:-1.9,lives:rules.lives}),alive:true}
    this.previous=null
    this.lastSend=-1e6
    this.remoteDistance=0
    this.theirs=this.mine=null
    this.finished=false
    this.paused=false
  }

  animateRemote(race,dt,now){
    sampleRecovery(this,now)
    if(this.previous){
      const o=this.previous
      const age=Math.max(0,(now-this.lastReceived)*.001)
      if(this.openLAN&&!this.arcade&&!this.host)alignWeather(race,o.time*.001,age,dt)
      if(this.arcade&&!this.host&&age<.22){
        // Keep the shared traffic timeline aligned across different display
        // rates. Slew gradually, never change the distance either car earned.
        const clock=o.time*.001+age+limit(this.latency(),0,200)*.0005
        const error=clock-race.time
        if(Math.abs(error)>.008)race.time+=limit(error*.12,-dt*.15,dt*.15)
      }
      const t=o.done?0:Math.min(.12,this.arcade?Math.max(0,race.time-o.time*.001):age)
      const weight=1-Math.exp(-dt*(this.arcade?29:22))
      if(this.arcade&&age<.12){
        this.remote.s+=this.remote.v*dt
        this.remote.x+=this.remote.vx*dt
      }
      // This runs per rider at the physics rate, not the slower packet rate.
      // Keep direct numeric field loads here; wire quantization remains table-driven.
      const r=this.remote,b=o.car
      r.s+=(b.s+b.v*t-r.s)*weight
      r.x+=(b.x+b.vx*t-r.x)*weight
      r.v+=(b.v-r.v)*weight; r.vx+=(b.vx-r.vx)*weight
      r.yaw+=turnDelta(b.yaw-r.yaw)*weight
      r.steer+=(b.steer-r.steer)*weight
      r.strut+=(b.strut-r.strut)*weight
      r.airY+=((this.arcade?predictLift(b,t):b.airY)-r.airY)*weight
      r.airPitch+=(b.airPitch-r.airPitch)*weight
      r.pitch+=(b.pitch-r.pitch)*weight; r.roll+=(b.roll-r.roll)*weight
      r.brake+=(b.brake-r.brake)*weight; r.nitro+=(b.nitro-r.nitro)*weight
      r.invulnerable+=(b.invulnerable-r.invulnerable)*weight
      r.lives+=(b.lives-r.lives)*weight; r.impact+=(b.impact-r.impact)*weight
      r.slip+=turnDelta(b.slip-r.slip)*weight
      const body=this.remote.tumbleRoll||0
      if(body||o.car.tumbleRoll){
        const d=(o.car.tumbleRoll||0)-body,next=body+weight*Math.atan2(Math.sin(d),Math.cos(d))
        this.remote.tumbleRoll=Math.atan2(Math.sin(next),Math.cos(next))
      }
      const pitch=this.remote.tumblePitch||0
      if(pitch||o.car.tumblePitch){
        const d=(o.car.tumblePitch||0)-pitch,next=pitch+weight*Math.atan2(Math.sin(d),Math.cos(d))
        this.remote.tumblePitch=Math.atan2(Math.sin(next),Math.cos(next))
      }
      this.remote.alive=o.alive
    }
  }

  motionRetryDue(race,now,interval,parked){
    const r=this.refusedMotion,b=race.companion
    return !r||now-r.at>=interval||this.lastSend!==r.lastSend||race.warps!==r.warp||
      parked!==r.parked||this.localSafeUntil!==r.safeUntil||!!b!==r.hasMate||
      (b&&((b.warps||0)!==r.mateWarp||(now<b.match.localSafeUntil)!==r.mateSafe))||
      (this.passenger&&this.passenger.needsIntroduction?.(race,now)!==false)
  }

  update(race,dt,now){
    const p=race.player
    if(this.finished||this.paused)return
    this.animateRemote(race,dt,now)
    this.passenger?.update(race,dt,now)
    for(const entry of this.extras??[])entry.animateRemote(race,dt,now)
    const distance=this.drift?courseLength:this.rules.length
    const done=!this.openLAN&&!this.arcade&&(!p.alive || (distance>0 && p.s>=distance))
    const parked=this.localAway&&(this.arcade||this.openLAN)
    const interval=parked?230:48
    if(!this.mine?.done && (done||now-this.lastSend>=interval&&(this.lastSend===-Infinity||this.motionRetryDue(race,now,interval,parked)))){
      const value=this.drift?race.score:Math.floor(p.s)
      const state={value,done,alive:p.alive,time:Math.round(race.time*1000)}
      if(this.arcade){
        state.travel=Math.floor(p.s-race.skipped)
        state.hits=p.hits
        state.jumps=p.landings
        state.points=race.score
        state.warps=race.warps
        // The host stores all peer histories in one archive. Stage the crew
        // before the primary sample so a due save includes this entire tick.
        for(const entry of this.extras??[])entry.records?.stageRide(state,entry.theirs)
        this.records?.sample(race.time,state,this.theirs)
      }
      // Open Downhill/Drift also have manual Recover/Retry. Ordinary
      // unwarped poses keep their original wire size; older peers may omit it.
      if(this.openLAN&&!this.arcade&&race.warps>0)state.warps=race.warps
      const car=pose(p,this.arcade)
      if(parked){
        car.v=car.vx=car.nitro=0
        delete car.airborne
        delete car.airV
        delete car.flightGravity
      }
      const mate=this.passenger?.packet(race,now)
      if(!parked)putRecovery(state,p)
      const sent=this.send({type:'state',id:this.id,...state,car,mate})
      // One congested seat can reject a broadcast after healthy seats took
      // it. Pace replaceable party movement; never count a partial delivery
      // as confirmed or defer a finish, companion retry or forced warp.
      if(sent||this.host&&this.arcade&&this.extras?.length&&mate===undefined){
        this.lastSend=now
        this.refusedMotion=null
      }else if(!done&&!mate?.who){
        // Keep the accepted clock/sample intact. Rebuild a fresh pose on the
        // next movement tick, not on all 120 physics callbacks during a stall.
        const r=this.refusedMotion??={}
        r.at=now;r.lastSend=this.lastSend;r.warp=race.warps;r.parked=parked;r.safeUntil=this.localSafeUntil
        r.hasMate=!!mate;r.mateWarp=mate?.warp;r.mateSafe=!!mate?.safe
      }else this.refusedMotion=null
      if(sent){
        this.mine=state
        if(mate?.who)this.passenger?.accepted?.(mate.seq)
      }
    }
    this.check()
  }

  receive(o){
    if(o.id!==this.id||this.finished)return
    if(o.type==='bump'&&this.contact&&!this.host){
      this.contact.receive(o)
      return
    }
    if(o.type==='result'&&!this.openLAN&&!this.arcade&&!this.host&&Number.isInteger(o.winner)&&[-1,0,1].includes(o.winner)){
      this.finished=true
      this.onFinish(o.winner===-1?-1:1-o.winner,limit(o.away,0,1e8),limit(o.home,0,1e8))
      return
    }
    if(o.type!=='state'||this.theirs?.done||!o.car||!Number.isFinite(o.time)||o.time<(this.theirs?.time??0))return
    const roam=this.arcade||this.openLAN
    const warp=roam?Math.floor(limit(o.warps,0,1e12)):0,lastWarp=this.previous?.warps??0
    // A restart is a new position at potentially the same simulation time.
    // Once that generation arrived, no older car (or nested seat) can undo it.
    if(roam&&warp<lastWarp)return
    const car=pose(o.car,this.arcade)
    const value=this.drift?limit(o.value,0,1e8):Math.floor(car.s)
    this.theirs={value,done:!this.openLAN&&!this.arcade&&o.done===true,alive:!!this.openLAN||this.arcade||o.alive===true,time:limit(o.time,0,this.arcade?1e15:1e9)}
    if(this.arcade){
      for(const field of ['travel','hits','jumps','points']){
        this.theirs[field]=Math.floor(limit(o[field],0,1e12))
      }
    }
    if(this.arcade||this.openLAN&&o.warps!==undefined){
      this.theirs.warps=warp
      if(warp>lastWarp||this.arcade&&Math.abs(car.s-this.remote.s)>95){
        Object.assign(this.remote,car)
        this.remote.tumbleRoll=car.tumbleRoll||0
        this.remote.tumblePitch=car.tumblePitch||0
      }
    }
    this.previous={...this.theirs,car}
    this.remoteDistance=car.s
    this.lastReceived=performance.now()
    if(roam&&Number.isSafeInteger(o.warps)&&o.warps>=0&&o.warps<=1e12)takeRecovery(this,o.halo,this.lastReceived,this.previous)
    this.passenger?.receive(o.mate,this.lastReceived,o.time)
    this.check()
  }

  check(){
    if(this.openLAN||this.arcade||!this.host||this.finished||!this.mine||!this.theirs)return
    const a=this.mine,b=this.theirs
    let winner=-1
    if(this.drift){
      if(!a.done||!b.done)return
    }else if(a.done&&a.alive||b.done&&b.alive){
      // Wait until both simulations cover the finish instant before
      // breaking a photo finish. Time is simulation time on each phone.
      if(!a.done&&a.time<b.time||!b.done&&b.time<a.time)return
      if(a.done&&a.alive&&b.done&&b.alive)winner=a.time===b.time?-1:a.time<b.time?0:1
      else winner=a.done&&a.alive?0:1
    }else if(!(a.done&&b.done||a.done&&b.value>a.value||b.done&&a.value>b.value))return
    if(winner===-1 && (this.drift||!a.alive||!b.alive))winner=a.value===b.value?-1:a.value>b.value?0:1
    if(!this.send({type:'result',id:this.id,winner,home:a.value,away:b.value}))return
    this.finished=true
    this.onFinish(winner,a.value,b.value)
  }
}
