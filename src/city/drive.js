import {response} from '../physics/damping.js'
import {endTouches} from '../physics/endwise.js'
import {twoPedals} from '../physics/burnout.js'
import {rampRoll} from '../physics/air-chassis.js'
import {hasDrive3Rules,continuousSupport} from '../physics/version.js'
import {enterRoad,roadFloor,railContact,validLocation,portalExit,passGrid,summitSpeed} from './ridge-road.js'
import {ridgeBank,ridgePitch,clearBankedRidgeSurface} from './ridge-surface.js'
import {ridgeOf,crest,entryGate} from './climbs.js'
import {bike,rideValid,strip,rideBike,fly} from './test-rides.js'
import {LastLight} from './last-light.js'
import {RelicHunt} from './relics.js'
import {parkingFloor} from './parking.js'
import {poolFloor} from './helios-pools.js'
import {dawnDialCourtFloor} from './site-solids.js'
import {GreenStart} from './signals.js'
import {TrafficPasses} from './traffic.js'
import {StreetLine} from './line.js'
import {dirtWeight,trailAt} from './trails.js'
import {WheelContact} from './curbs.js'
import {StreetState} from './street.js'
import {sampleWeather,stepWeather} from '../conditions.js'
import {ramanchikId} from '../collection.js'
import {chooseDrive} from '../physics/session.js'
import {soloNitroBoost} from '../physics/nitro.js'
import {stepVehicle} from '../physics/vehicle.js'
import {gravity,touchdown,liftOff,airborneRotation} from '../physics/suspension.js'
import {block,district,hairpin,clamp,wrap,angle,elevation,elevationGradient,rampGrade,rampLevel,mapDistrict,street,eventById} from './atlas.js'
import {walls} from './walls.js'
import {rampBlocksStop,rampWalls} from './ramp-walls.js'
import {rockTopContains} from './rock-footprints.js'
import {mouthRailContains,mouthRailTopAt} from './mouth-rails.js'
import {savedVista} from './pockets.js'
import {insideSolid,chunks,chunkIndex} from './blocks.js'
import {markCityTakeoff} from './takeoff-pose.js'

const still={}
// Match the exact variable-step response as well as archived 120 Hz inputs.
const followAir=response(5.6),followGrade=response(25),followBank=response(19),followPitch=response(14)

function roofRunup(game){
  if(game.player.variant!==ramanchikId||game.handling==='adrenaline')return 0
  const weather=game.weather
  // The taxi is acceleration-limited on a short wet run-up. Look through
  // the brief weather transition too, without mutating the shared front.
  const predicted=weather&&{...weather}
  const grip=predicted?Math.min(weather.grip,sampleWeather(predicted,game.time+6),sampleWeather(predicted,game.time+13)):1
  if(game.handling==='downhill')return grip<.77?65:grip<.97?45:20
  if(grip<.77)return 45
  return grip<(game.handling==='pro'?.95:.89)?20:0
}

// All ramps are solid lengthwise from the painted entry to the very last
// metre. A wheel may also land on a roof from either side. Use the higher
// end of a flight step for swept contact on the way down.
export function floorAt(x,z,altitude,out={},shelters){
  if('paved' in out)delete out.paved
  const ground=elevation(x,z)
  clearBankedRidgeSurface(out)
  out.y=ground
  out.structure=null
  out.ramp=null
  const tile=chunks[chunkIndex(x,z)],slabs=tile.nearby
  for(let i=0;i<slabs.length;i++){
    const slab=slabs[i]
    if(slab.orchidStem)continue
    if(slab.kind==='canopy'||slab.copperStem||slab.galleryLamp||slab.tapeBeachShelter&&shelters?.[slab.shelterId])continue
    if(slab.mouthRail){
      if(slab.top<=out.y||slab.y>altitude+.27||!mouthRailContains(slab,x,z))continue
      const top=mouthRailTopAt(slab,x,z)
      if(top>out.y&&top<=altitude+.27){out.y=top;out.structure=slab}
      continue
    }
    if(slab.top<=out.y||slab.top>altitude+.27)continue
    const dx=wrap(x-slab.x),dz=wrap(z-slab.z)
    if(Math.abs(dx)<=slab.w*.5&&Math.abs(dz)<=slab.d*.5&&
       (slab.kind!=='rock'||rockTopContains(slab,dx,dz)!==false)){
      out.y=slab.top
      out.structure=slab
    }
  }
  const localRamps=tile.floorRamps
  for(let i=0;i<(localRamps?.length??0);i++){
    const r=localRamps[i],l=(r.dir??1)*wrap(z-r.z)
    if(l<0||l>r.d||Math.abs(wrap(x-r.x))>r.w*.5)continue
    const y=rampLevel(r,z)
    if(y>=out.y-.02&&y<=altitude+.68){
      out.ramp=r
      out.y=y
    }
  }
  if(out.ramp){
    out.gx=0
    out.gz=rampGrade(out.ramp,z)
  }else if(out.structure){
    out.gx=out.gz=0
  }else elevationGradient(x,z,out)
  if(tile.heliosPool)poolFloor(tile.heliosPool,x,z,altitude,out)
  dawnDialCourtFloor(x,z,altitude,out)
  parkingFloor(x,z,altitude,out)
  return out
}

function pedals(p,surface,command,dt,out){
  const brake=command.brake||0
  const overlap=brake>=.72&&twoPedals(p,surface,command)
  p.backTimer=brake>.32&&p.v<.36&&!p.airborne&&!overlap?p.backTimer+dt:0
  if(p.backTimer>.38)p.reverse=true
  if(p.reverse&&p.v<.4&&(brake<.15||overlap))p.reverse=false
  surface.reverse=p.reverse
  if(!p.reverse)return command
  out.steer=command.steer||0
  out.throttle=brake
  out.brake=command.nitro?1:command.throttle||0
  out.handbrake=command.handbrake||0
  return out
}

// Sample the direction of travel, including sideways drift, rather than
// the heading of the bonnet. Span multiple 3 m terrain cells to avoid
// treating a single triangle edge as a take-off ramp.
function groundLoad(p,r,ground){
  const v=Math.hypot(p.mx,p.mz)
  r.normalAccel=0
  r.launch=0
  if(p.airborne||v<4||ground.structure&&!ground.ramp)return
  if(p.ridge){
    const speed=p.mx*ground.fx+p.mz*ground.fz
    if(ground.banked){
      const side=-p.mx*ground.fz+p.mz*ground.fx
      r.normalAccel=(ground.vertical*speed*speed+2*ground.twist*speed*side)*ground.ny**3
    }else r.normalAccel=ground.vertical*speed*speed/(1+ground.grade**2)**1.5
    const limit=gravity+.00029*speed*speed
    if(r.normalAccel<-limit&&v>14)r.launch=limit
    return
  }
  if(ground.ramp){
    r.normalAccel=ground.ramp.h*1.72*(p.mz/ground.ramp.d)**2
    return
  }
  const span=clamp(.104*v,4.5,9)
  const dx=p.mx*span/v,dz=p.mz*span/v
  const forward=elevation(p.x+dx,p.z+dz),back=elevation(p.x-dx,p.z-dz)
  const grade=(forward-back)/(2*span)
  r.normalAccel=(forward+back-2*ground.y)*(v/span)**2/(1+grade*grade)**1.5
  // The wing limits high-speed flight on rolling streets. It has no
  // authority over deliberate jumps, roof edges or long-jump records.
  const g=gravity+(p.adrenaline ? .00043 : .00028)*v*v
  if(v>14&&r.normalAccel<-g*.985)r.launch=g
}

function motion(game,dt,command,ground){
  const p=game.player,r=game.surface
  const x=p.x,z=p.z,s=p.s,a=p.azimuth,c=Math.cos(a),sn=Math.sin(a)
  r.overdrive=game.arena.rank>1?(game.arena.rank-1)*.063:0
  r.slope=ground.gx*sn-ground.gz*c
  r.crossSlope=ground.gx*c+ground.gz*sn
  const verges=!p.ridge&&!ground.structure&&!ground.ramp?street(x,z):0
  const trail=verges>12&&trailAt(x,z)
  p.loose=trail?dirtWeight(trail,x,z,verges):0
  const grip=verges<13?1:.86
  r.grip=(p.loose?grip+(trail.grip-grip)*p.loose:grip)*game.grip*(game.weather?.grip??1)
  // Only the two actual roof approaches use their calibrated launch.
  // Crossing their longitude on the far side of the city must not change
  // steering gain. Keep the final approach to a pass on the original tune.
  const stunt=z<240&&z>-272&&(Math.abs(wrap(x-480))<13||Math.abs(wrap(x-600))<13)
  r.practice=game.handling==='downhill'
  r.citySport=r.preset==='sport'&&!stunt&&!p.ridge
  if(game.nitroRule===soloNitroBoost){
    const local=!game.match&&!game.openLAN&&!game.localRiders
    r.nitroRule=local&&!p.ridge&&!p.prototype&&!game.arena.active&&!game.arena.offered&&
      !stunt&&!ground.ramp&&!ground.structure?soloNitroBoost:null
  }
  r.streetClutch=r.citySport&&!ground.ramp&&!ground.structure&&
    !(eventById[game.lastStop]?.climb&&Math.abs(z-eventById[game.lastStop].z)<39&&Math.abs(x-eventById[game.lastStop].x)<20)
  groundLoad(p,r,ground)
  if(p.prototype===bike){
    const cmd=pedals(p,r,command,dt,game.reverseCommand)
    rideBike(game,dt,cmd)
    return
  }
  const cmd=pedals(p,r,command,dt,game.reverseCommand)
  // Rotate velocity into the body's frame, run the Downhill tyre model, then
  // transform the signed displacement and final velocity back into the map.
  p.v=p.mx*sn-p.mz*c
  p.vx=p.mx*c+p.mz*sn
  p.x=p.s=p.yaw=p.heading=0
  // When the tyres leave the ground, changing their spin reacts against
  // the chassis. It must not steer the flight path or add lift. Limit the
  // impulse at a discontinuity (e.g. wheels reset by impact).
  const d=p.dynamics
  r.freeFlight=p.airborne&&!p.ridge
  const legacySpin=r.freeFlight&&d.wheelImpulse==null?d.frontWheel+d.rearWheel:0
  stepVehicle(p,dt,cmd,game.setup,r)
  if(r.freeFlight){
    if(d.wheelImpulse==null){
      const {wheelbase,radius,cgHeight}=game.setup
      const inertia=.28*wheelbase*wheelbase+cgHeight*cgHeight
      const impulse=.024*radius*(d.frontWheel+d.rearWheel-legacySpin)/inertia
      d.flightRate+=clamp(impulse,-dt*.62,dt*.62)
    }
    const wind=clamp(p.v*p.v/2500,0,1.8)
    d.yawRate*=1-dt*(.09+.16*wind)
    d.bankRate+=dt*.23*wind*Math.sin(p.slip)
  }
  p.mx=p.v*sn+p.vx*c
  p.mz=p.vx*sn-p.v*c
  p.azimuth=angle(a+p.yaw)
  const dx=p.x*c+p.s*sn,dz=p.x*sn-p.s*c
  p.s=s+Math.hypot(dx,dz)
  p.x=wrap(x+dx)
  p.z=wrap(z+dz)
}

function flight(game,dt,prior,next,railResolved=false){
  const p=game.player
  const setup=hasDrive3Rules(game.surface.version)&&!p.prototype?game.setup:null
  const edge=prior.ramp&&!next.ramp||prior.structure&&prior.structure!==next.structure&&!next.ramp
  const vy=prior.gx*p.mx+prior.gz*p.mz
  const leaving=edge&&p.altitude-next.y>.12 || p.altitude+dt*vy-next.y>.115
  const crest=!edge&&game.surface.launch&&game.time-p.landAt>.32&&!next.structure&&!next.ramp
  if(!p.airborne&&(leaving||crest)){
    p.airborne=true
    // At a crest the springs unload through their last few centimetres.
    // The rebound contribution is bounded by the stored suspension speed.
    p.airV=crest?Math.max(vy,(next.y-p.altitude)/dt)+clamp(p.dynamics.heaveRate,0,.45):vy
    p.launchX=p.x;p.launchZ=p.z;p.launchAt=p.s
    p.launch=prior.ramp?.name||(crest?'Crest':'Drop')
    p.flight=0
    // Keep the chassis' actual pitch and angular velocity. A suspension that
    // hasn't quite reached the departure grade cannot snap there in free fall.
    // Older input tapes retain their original solver and presentation bridge.
    if(!setup){markCityTakeoff(game,dt);p.airPitch=p.grade}
    liftOff(p,0,setup)
    if(prior.ramp)rampRoll(p,setup,wrap(p.x-prior.ramp.x),prior.ramp.w*.5,Math.cos(p.azimuth),Math.max(0,vy),null,null,Math.sin(p.azimuth))
    // Roof transfers have short landing zones. The active wing produces
    // speed-squared downforce on these ramps. The open jump keeps full range.
    const assisted=prior.ramp?.name
    const aero=assisted==='Skyglass'?49:assisted==='Roofline'||assisted==='Lift'?38:0
    p.downforce=crest?game.surface.launch-gravity:p.adrenaline&&aero?Math.max(0,vy>0?gravity*((p.mz/aero)**2-1):0):0
  }
  const oldY=p.altitude
  if(p.airborne){
    p.flight+=dt
    const g=gravity+p.downforce
    p.altitude+=dt*(p.airV-.5*g*dt)
    p.airV-=g*dt
    airborneRotation(p,dt,Math.hypot(p.mx,p.mz))
    p.grade+=(p.airPitch-p.grade)*followAir(dt)
    if(next.y<=oldY+.34&&endTouches(p,setup,p.altitude-next.y,next.gx*p.mx+next.gz*p.mz-p.airV,continuousSupport(game.surface.version))){
      const impact=Math.max(0,next.gx*p.mx+next.gz*p.mz-p.airV)
      if(p.flight>.085||impact>2||p.launch!=='Crest')p.landings++
      p.landAt=game.time
      p.flightLength=Math.hypot(wrap(p.x-p.launchX),wrap(p.z-p.launchZ))
      p.airborne=false
      p.airV=0
      // A loaded wing settles as the suspension takes over.
      const normal2=1+next.gx**2+next.gz**2
      const shock=impact/Math.sqrt(normal2*g/gravity)
      // Project onto the landing plane. A rising bank opposes travel.
      const impulse=Math.min(impact/normal2,14)
      p.mx-=next.gx*impulse
      p.mz-=next.gz*impulse
      const grade=Math.atan(next.gx*Math.sin(p.azimuth)-next.gz*Math.cos(p.azimuth))
      const loss=touchdown(p,shock,p.airPitch-grade,setup,continuousSupport(game.surface.version))
      const contactBank=next.banked?ridgeBank(next,p.azimuth):Math.atan(next.gx*Math.cos(p.azimuth)+next.gz*Math.sin(p.azimuth))
      p.rollRate+=clamp((p.bank-contactBank)*shock*.38,-.55,.55)
      p.mx*=1-loss
      p.mz*=1-loss
    }
  }
  if(!p.airborne){
    p.altitude=next.y
    p.airV=0
    const sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth)
    p.grade+=(Math.atan(next.gx*sn-next.gz*cs)-p.grade)*followGrade(dt)
    const contactBank=next.banked?ridgeBank(next,p.azimuth):Math.atan(next.gx*cs+next.gz*sn)
    p.bank+=(contactBank-p.bank)*followBank(dt)
    p.airPitch+=(p.grade-p.airPitch)*followPitch(dt)
  }
  p.strut=p.dynamics.deflection
  p.strutRate=p.dynamics.heaveRate
  if(p.ridge){if(!railResolved)railContact(game,next)}
  else{
    walls(game,oldY)
    rampWalls(game,oldY,prior,next)
  }
  p.airY=Math.max(0,p.altitude-next.y)
  p.v=Math.hypot(p.mx,p.mz)
  p.heading=p.v>.18?Math.atan2(p.mx,-p.mz):p.azimuth
  p.yaw=p.azimuth
  p.slip=p.v>.18?angle(p.azimuth-p.heading):0
  if(p.reverse)p.slip=angle(p.slip-Math.sign(p.slip)*Math.PI)
  p.vx=p.mx*Math.cos(p.azimuth)+p.mz*Math.sin(p.azimuth)
}

export class City {
  city=true
  time=0
  score=0
  bots=[]
  traffic=[]
  ramps=[]
  warps=0
  hits=0
  bump=-1
  grip=1
  reverseCommand={}
  arena=new LastLight()
  line=new StreetLine()
  streets=new StreetState()
  wheels=new WheelContact()
  hunt
  trafficFlow=new TrafficPasses()
  trafficOffset=0
  constructor(seed,variant=0,preset='sport',tuning=null,analog={},match=null,open=null,nitroRule=null,huntStorage){
    this.hunt=new RelicHunt(huntStorage)
    this.seed=seed
    this.match=match
    this.openLAN=open
    // No mid-run rule switches or network replay flag; only the caller's
    // explicit local lane can select the non-scoring tune.
    if(!match&&!open&&nitroRule===soloNitroBoost)
      Object.defineProperty(this,'nitroRule',{value:nitroRule})
    this.player={variant,alive:true,name:'You'}
    chooseDrive(this,['pro','adrenaline','downhill','noobies'].includes(preset)?preset:'sport',tuning,analog)
    this.surface.free=true
    this.ground={}
    this.future={}
    this.travel('orbital',match?.seat??0)
    this.warps=0
  }
  greenStart=new GreenStart()
  testRide(id){
    if((id!==0&&!rideValid(id))||this.player.ridge||this.arena.active||this.match?.battle?.current)return false
    const p=this.player,seat=this.match?.seat??0
    const origin=!p.prototype?{id:this.lastStop,spot:p.airborne?null:
      {x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,vista:this.lastVista}}:this.rideOrigin
    this.daily=null
    if(id===0)this.travel(origin?.id??'glass',seat,origin?.spot)
    else{
      this.travel('orbital',seat,strip(id,seat))
      p.prototype=id
      this.rideOrigin=origin
      p.tank=1;p.empty=false
    }
    if(this.match){
      this.match.lastSend=-Infinity
      this.match.localSafeUntil=performance.now()+850
    }
    return true
  }
  recoveryPoint(p=this.player,last=this.recovery){
    const ground={}
    const safe=(x,z)=>{
      const h=floorAt(x,z,elevation(x,z),ground,this.streets.shelters)
      if(h.ramp||h.structure||street(x,z)>8||insideSolid(x,h.y+.7,z,2.5,false,this.streets.shelters)||rampBlocksStop(x,z,h.y))return false
      return !this.match?.drivers?.some(peer=>{
        const other=peer.previous?.car
        return other&&!other.ridge&&Math.hypot(wrap(x-other.x),wrap(z-other.z))<6
      })
    }
    // A previous map destination is not a fallback for Recover. Retain the
    // nearby clear lane even when tapping again before the car starts moving.
    if(last&&!last.ridge&&Math.hypot(wrap(p.x-last.x),wrap(p.z-last.z))<88&&safe(last.x,last.z))return last
    const horizontal=Math.round(p.z/block)*block,vertical=Math.round(p.x/block)*block
    let best,cost=Infinity
    function consider(x,z,dir){
      const d=Math.hypot(wrap(x-p.x),wrap(z-p.z))+3*(1-Math.cos(p.azimuth-dir))
      if(d<cost&&safe(x,z)){cost=d;best={x,z,azimuth:dir}}
    }
    const north=Math.cos(p.azimuth)>=0?0:Math.PI,east=Math.sin(p.azimuth)<0?-Math.PI/2:Math.PI/2
    for(const delta of [0,-9,9,-21,21,-36,36,-55,55]){
      const z=wrap(p.z+delta)
      if(vertical!==-district)consider(wrap(vertical),z,north)
      // Lyra bends almost half a block into the neighbouring grid column.
      // Test its real centreline and align to the local road, not grid north.
      if(Math.abs(vertical+district)<=block){
        const x=-district+hairpin(z),tangent=Math.atan2(hairpin(z-1.5)-hairpin(z+1.5),3)
        consider(x,z,Math.cos(p.azimuth-tangent)<0?angle(tangent+Math.PI):tangent)
      }
      consider(wrap(p.x+delta),wrap(horizontal),east)
    }
    return best
  }
  travel(id,seat=0,destination=null){
    const goal=eventById[id]??eventById.orbital
    const p=this.player
    // The usual far-right guest slot is outside a mountain mouth's lane.
    // Queue that seat behind the lead car instead of facing a stone pier.
    const rearMouth=!destination&&seat===3?goal.climb:null
    let a=destination?.azimuth??goal.angle
    let x=wrap(destination?.x??goal.x+(rearMouth?0:[0,4,-4,7.5][seat]))
    let z=wrap(destination?.z??goal.z+(rearMouth?-9*rearMouth.dir:seat?7:0)+(!destination&&id==='roofs'?roofRunup(this):0))
    let y=destination?.altitude??elevation(x,z)
    if(destination?.ridge&&!validLocation(destination))return false
    if(!destination?.ridge){
      // Old parking and recovery poses can be below a high ramp. The tyre
      // query intentionally ignores unmountable decks; use the wall volume
      // too, without moving a driver who actually parked on the deck.
      const landed=floorAt(x,z,y,undefined,this.streets.shelters)
      if(!landed.ramp&&rampBlocksStop(x,z,landed.y)){
        const clear=this.recoveryPoint({x,z,azimuth:a},null)
        if(!clear)return false
        x=clear.x;z=clear.z;a=clear.azimuth
        y=elevation(x,z)
      }
    }
    p.prototype=0
    if('tumbleRoll' in p)p.tumbleRoll=0
    if('tumblePitch' in p)p.tumblePitch=0
    p.rollLatch=false
    p.barrel=p.stunts=0;p.spinDir=-1
    this.rideOrigin=null
    p.ridge=destination?.ridge||0
    p.climb=p.ridge?destination.climb:0
    p.x=x;p.z=z
    const ground=p.ridge?roadFloor(p,this.ground):floorAt(x,z,y,this.ground,this.streets.shelters)
    this.recovery=null
    this.climbing=this.summit=false
    this.warps++
    this.returnAt=-1
    this.portalStart=false
    this.wheels.clear()
    this.settle=false
    this.district=ridgeOf(p)?.zone??mapDistrict(x,z)
    const grade=ground.banked?ridgePitch(ground,a):0,bank=ground.banked?ridgeBank(ground,a):0
    Object.assign(p,{x,z,altitude:ground.y,mx:0,mz:0,v:0,vx:0,heading:a,azimuth:a,yaw:a,slip:0,brake:0,boost:0,
      backTimer:0,reverse:false,roll:0,rollRate:0,pitchRate:0,pitch:0,steer:0,handbrake:0,gear:1,shift:0,rpm:900,
      airY:0,airV:0,downforce:0,airPitch:grade,grade,bank,airborne:false,flight:0,landings:p.landings||0,landAt:-12,
      loose:0,strut:0,strutRate:0,kerbLift:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false,hitTime:0,impact:0,hits:this.hits,passes:0,closePasses:0,invulnerable:0,
      impactSpeed:0,scrape:0,launch:'',launchAt:p.s,nitro:0,flightLength:0})
    for(const key in p.dynamics)p.dynamics[key]=0
    this.bump=-1
    this.lastStop=ridgeOf(p)?.id??id
    this.lastVista=!p.ridge?savedVista(id,destination?.vista)?.id??'':''
    if(destination&&!p.ridge&&!ground.structure&&!ground.ramp&&street(x,z)<8)
      this.recovery={x,z,azimuth:a,s:p.s}
    this.trafficFlow.combo=this.trafficFlow.until=0
    this.line.reset(p)
    this.events?.reset(this)
    if(p.ridge&&this.events){this.events.goal='';this.events.timer=0}
    return true
  }
  startRidge(gate,direction){
    if(!gate||this.arena?.active||this.match?.battle?.current||this.player.prototype)return false
    const grid=passGrid(this,gate,direction)
    if(!grid)return false
    this.daily?.fail(this.time,'Mountain road')
    if(!this.travel(gate.id,this.match?.seat??0,grid))return false
    if(direction===1)this.launchPortal(true)
    else{
      this.player.invulnerable=1.5
      this.returnAt=this.time
      this.player.tank=1
      this.player.empty=false
      if(this.match){
        this.match.localSafeUntil=performance.now()+1500
        this.match.lastSend=-Infinity
      }
    }
    return true
  }
  // The lens, the unlocked map marker and Retry all use this release.
  // travel() has already cleared the chassis, tyre and drivetrain history.
  launchPortal(toStart,speed=0){
    const p=this.player,d=p.dynamics
    this.returnAt=this.time
    this.portalStart=toStart
    if(toStart){
      speed=summitSpeed
      p.tank=1
      p.empty=false
      p.afterglow=0
    }
    p.v=speed
    p.mx=Math.sin(p.azimuth)*speed
    p.mz=-Math.cos(p.azimuth)*speed
    d.frontWheel=d.rearWheel=d.longitudinal=speed
    p.rpm=Math.max(this.setup.idle,speed/this.setup.radius*this.setup.finalDrive*this.setup.gears[0]*30/Math.PI)
    p.airPitch=-Math.atan(this.ground.grade)
    p.invulnerable=.68
    if(this.match){
      this.match.lastSend=-Infinity
      this.match.localSafeUntil=performance.now()+680
    }
  }
  retrace(resuming){
    const p=this.player
    this.district=ridgeOf(p)?.zone??mapDistrict(p.x,p.z)
    this.trafficFlow.clock=this.time+this.trafficOffset
    if(!resuming)return
    if(p.ridge)roadFloor(p,this.ground)
    else floorAt(p.x,p.z,p.altitude,this.ground,this.streets.shelters)
    this.recovery=null
    this.climbing=this.summit=false
    this.wheels.clear()
    this.bump=-1
    this.trafficFlow.combo=this.trafficFlow.until=0
    if(p.ridge)this.lastStop=ridgeOf(p).id
    p.launch=''
    p.launchAt=p.s
    p.flightLength=0
  }
  step(dt,command=still){
    this.#stepPhysics(dt,command)
    // Observe the completed simulation pose, including any drive-through
    // portal. Unattached simulations cannot write player exploration.
    this.exploration?.tick(dt)
  }
  #stepPhysics(dt,command){
    const p=this.player
    this.time+=dt
    stepWeather(this)
    if(this.arena.phase&&!this.match)this.arena.update(this)
    if(this.arena.hold)return
    p.invulnerable=Math.max(0,p.invulnerable-dt)
    p.impact=Math.max(0,p.impact-2.6*dt)
    p.scrape=Math.max(0,p.scrape-dt)
    if(p.prototype>bike){
      if(!this.inspecting)fly(this,dt,command,floorAt)
      this.district=mapDistrict(p.x,p.z)
      this.trafficFlow.clock=this.time+this.trafficOffset
      return
    }
    // The local wheel patch lift rides above the centreline elevation.
    p.altitude-=p.kerbLift
    p.kerbLift=0
    const prior=this.ground
    const x=p.x,z=p.z,fromD=p.climb
    motion(this,dt,command,prior)
    const was=ridgeOf(p)
    const joined=!p.prototype&&!was&&enterRoad(p,z)
    if(joined){
      this.daily?.fail(this.time,'Mountain road')
      this.line.reset(p)
      this.wheels.clear()
      this.trafficFlow.combo=this.trafficFlow.until=0
      this.lastStop=joined.id
      this.district=joined.zone
      this.recovery=null
      this.events?.reset(this)
      if(this.events){this.events.goal='';this.events.timer=0}
      this.summit=false
      this.climbing=true
    }else if(was&&p.climb<3&&wrap(p.z-was.z)*was.dir<0){
      p.ridge=p.climb=0
      this.recovery=null
      if(this.summit&&this.events?.enabled)this.events.prize(was.id,was.name+' · Round trip')
      this.climbing=this.summit=false
    }
    const next=p.ridge?roadFloor(p,this.future):floorAt(p.x,p.z,p.altitude,this.future,this.streets.shelters)
    const branch=!!p.ridge&&!!(was?.branch??joined?.branch)
    if(branch){
      // The centre before motion (not a stale prior.side after last tick's
      // rail correction) determines the occupied corridor. Resolve the rail
      // before sampling support/landing for this candidate; no gap floor.
      const fromSide=was?.branch?wrap(z-prior.z)*prior.fx-wrap(x-prior.x)*prior.fz:next.side
      railContact(this,next,was?.branch?fromD:p.climb,fromSide)
    }
    flight(this,dt,prior,next,branch)
    if(!p.ridge)this.wheels.update(this,next,dt)
    this.ground=next
    this.future=prior
    if(p.ridge){
      this.trafficFlow.clock=this.time+this.trafficOffset
      if(this.climbing&&p.climb>=crest&&!p.airborne)this.summit=true
      // A descent ends at the painted line. The car keeps rolling through
      // the approach and back into town without a warp or an arrival flash.
      if(was&&(p.climb>crest||prior.d<entryGate.d&&p.climb>=entryGate.d)){
        const exit=portalExit(this,was,prior,next)
        if(exit){
          const toStart=exit.climb>crest
          const speed=clamp(Math.hypot(p.mx,p.mz),9,24)
          if(this.travel(was.id,0,exit)){
            this.launchPortal(toStart,speed)
            return
          }
        }
      }
      if(!p.airborne&&!p.impact&&p.v>6&&(!this.recovery||p.s-this.recovery.s>24))
        this.recovery={x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,s:p.s,ridge:p.ridge,climb:p.climb}
      return
    }
    this.district=mapDistrict(p.x,p.z)
    if(!p.airborne&&!next.structure&&!next.ramp&&p.v>6&&!p.impact&&
       (!this.recovery||p.s-this.recovery.s>24)&&street(p.x,p.z)<8&&
       !insideSolid(p.x,p.altitude+.7,p.z,2.5,false,this.streets.shelters)&&!rampBlocksStop(p.x,p.z,p.altitude)){
      this.recovery={x:p.x,z:p.z,azimuth:p.azimuth,s:p.s}
    }
    const priorHits=this.trafficHits??this.hits
    this.trafficFlow.clock=this.time+this.trafficOffset
    this.trafficFlow.update(this,x,z,dt)
    if(this.hits!==priorHits)this.trafficFlow.combo=0
    this.trafficHits=this.hits
    this.streets.tick(this,dt)
    if(this.arena.active||p.prototype)return
    this.greenStart.tryAt(this)
    if(this.nitroRule!==soloNitroBoost)this.hunt.tick(p)
    this.recorder?.tick(this)
    this.events?.tick(this,x,z,dt)
    this.daily?.tick(this,x,z,dt)
    this.line.tick(this,dt,command,x,z)
  }
}
