import {endTouches} from './endwise.js'
import {conditionKey,forecasts} from '../conditions.js'
import { arcadeHeight } from '../arcade-track.js'
import { initVehicle, stepVehicle } from './vehicle.js'
import {gravity,touchdown,liftOff,airborneRotation} from './suspension.js'
import { getSetup, validateTuning } from './profiles.js'
import { createJudge } from './drift-score.js'
import { hasCatchRules, hasRollingRecoveryRules, hasTaxiTuneRules, hasPivotRules, hasContactRules, hasAirRules, hasAxleRules, hasDrive3Rules, hasEndRules, hasDriverSport, continuousSupport, hasWorkshopRules, firstRuleset, previousRuleset, presetName, ruleset, zxcRuleset, rulesetFor, scoreRulesetFor } from './version.js'
import {orbitalContact,orbitalAir} from './orbital-contact.js'

const fraction=value=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):1

// Only reconstruct configuration from the registry. Never hydrate executable
// setup fields or torque tables from local storage or an incoming packet.
export function configureDrive(race,preset,tuning,analog={},version=ruleset){
  if(presetName(preset)==='classic'||race.duel||race.match||race.trial||race.roads)return false
  return installDrive(race,preset,tuning,analog,version)
}

// Preset identity is persisted separately from the solver family: Noobies
// runs the released Sport forces, including handbrake, tyre and drivetrain.
function setPreset(road,preset,tune){
  road.preset=preset==='noobies'?'sport':preset
  road.driverSport=preset==='sport'&&hasDriverSport(road.version)&&tune?.preset!=='zxc-raw'
}

function installDrive(race,preset,tuning,analog,version=ruleset){
  const p=race.player
  const tune=validateTuning(tuning)
  // A new parts loadout cannot be injected into an older checkpoint or
  // replay. Preserve its actual V1 offsets and the original car for that era.
  const workshop=hasWorkshopRules(version),drive3=hasDrive3Rules(version)
  if(tune&&!workshop&&tune.version!==1)return false
  // The format of workshop tunes stays V2. This named setup did not
  // exist in Tune2 and only belongs to the ZXC, even in a restored save.
  if(tune?.preset==='zxc-raw'&&(!drive3||p.variant!==31))return false
  const zxc2=version===zxcRuleset
  const setup=getSetup(p.variant,tune,!hasAirRules(version),!workshop&&!zxc2,zxc2,!drive3,!hasTaxiTuneRules(version))
  if(preset==='noobies'&&!hasDriverSport(version))return false
  const road={version,curvature:0,slope:0,vertical:0,grip:1,
    speedAssist:fraction(analog.speedAssist),lockAssist:fraction(analog.lockAssist),
    counterAssist:fraction(analog.counterAssist)}
  setPreset(road,preset,tune)
  Object.defineProperties(race,{
    handling:{value:preset,configurable:true}, setup:{value:setup,configurable:true},
    tune:{value:tune,configurable:true}, surface:{value:road,configurable:true}
  })
  if(!('empty' in p)){p.empty=false;p.tank=1}
  if(drive3)p.tumbleRoll=0
  else delete p.tumbleRoll
  initVehicle(p,hasAxleRules(version),hasAirRules(version))
  if(hasEndRules(version)){
    p.tumblePitch=p.dynamics.endRate=0
  }else{
    delete p.tumblePitch
    delete p.dynamics.endRate
  }
  if(version!==firstRuleset && 'bestChain' in race){
    // Drift/Downhill share the ribbon solver, not the Highway brake-pivot
    // controls. Independently allow a physically caught spin to release.
    road.rollingRecovery=hasRollingRecoveryRules(version)
    road.controlledRecovery=hasCatchRules(version)
    race.judge=createJudge(p)
  }
  return true
}

export function driveConfig(race){
  if(!race.handling)return null
  const {speedAssist,lockAssist,counterAssist}=race.surface
  return {version:rulesetFor(race),preset:race.handling,tune:race.tune,speedAssist,lockAssist,counterAssist}
}
export function restoreDrive(race,config){
  if(config?.version===previousRuleset&&!('bestChain' in race))return false
  if(!config||(!hasAxleRules(config.version)&&config.version!==firstRuleset&&config.version!==previousRuleset))return false
  if(config.tune!==null&&!validateTuning(config.tune))return false
  for(const name of ['speedAssist','lockAssist','counterAssist']){
    if(fraction(config[name])!==config[name])return false
  }
  if(presetName(config.preset)==='classic')return false
  return installDrive(race,config.preset,config.tune,config,config.version) && config.version===rulesetFor(race)
}

// Only an explicit game or lobby selection can cross the Classic boundary.
// Keep the body at its current position and carry forward the actual velocity.
// A mixed run stays playable and resumable but cannot claim either record.
export function chooseDrive(race,preset,tuning,analog={},inProgress=false){
  if(!race?.player||race.trial||race.lesson||race.match?.mountain)return false
  const cityOnly=preset==='adrenaline'||preset==='downhill'
  if(cityOnly&&!race.city)return false
  if(!cityOnly)preset=presetName(preset)
  if((race.course||race.city)&&preset==='classic')return false
  if((race.handling||'classic')===preset)return true
  const p=race.player
  if(preset==='noobies'&&race.surface&&!hasDriverSport(race.surface.version))return false
  if(inProgress)Object.defineProperty(race,'mixed',{value:true,configurable:true})
  if(race.city)p.adrenaline=preset==='adrenaline'
  // Mode-specific rack and tyre response are selected by surface.preset at the
  // next physics tick. Keep the equipped setup, wheel speed and weight transfer.
  if(race.handling&&preset!=='classic'){
    Object.defineProperty(race,'handling',{value:preset,configurable:true})
    setPreset(race.surface,preset,race.tune)
    return true
  }
  const drift='bestChain' in race
  if(drift){
    race.resetChain()
    delete race.judge
    p.wheel=p.steer
    p.rearGrip=1
    p.slipRate=0
  }
  if(p.dynamics){
    delete p.dynamics
    delete p.tumbleRoll
    delete p.tumblePitch
    for(const key of ['handling','setup','tune','surface'])delete race[key]
  }
  if(preset==='classic'){
    if(drift){
      delete p.empty
      p.v=Math.min(43,Math.max(5,p.v))
      p.slip=Math.max(-.7,Math.min(.7,p.slip))
      p.heading=Math.asin(Math.max(-.55,Math.min(.55,p.vx/p.v)))
      p.yaw=p.heading+p.slip
      p.nitro=0
    }else if(race.roads){
      p.v=Math.max(26.5,Math.min(82,p.v))
      p.yaw=Math.atan2(p.vx,p.v)
      for(const field of ['heading','handbrake','slip'])delete p[field]
    }else{
      p.slip=Math.min(.75,Math.max(-.75,p.slip))
      p.yaw=p.heading+p.slip
    }
    return true
  }
  const lock=!!race.match||!!race.openLAN
  return installDrive(race,preset,lock?null:tuning,lock?{}:analog)
}

export function driveArcade(race,dt,command){
  const road=race.surface,p=race.player
  const centre=arcadeHeight(p.s),before=arcadeHeight(p.s-1),after=arcadeHeight(p.s+1)
  road.slope=(after-before)*.5
  road.vertical=before+after-2*centre
  road.brakePivot=hasPivotRules(road.version)&&(road.driverSport||road.preset==='pro'&&race.tune?.preset!=='zxc-raw')
  road.forwardClutch=road.brakePivot||road.driverSport&&hasContactRules(road.version)
  p.crestLoad=-road.vertical*p.v*p.v
  stepVehicle(p,dt,command,race.setup,road)
  return road.slope
}
export function driveCourse(race,dt,command){
  const course=race.course,p=race.player,s=p.s,road=race.surface
  const banked=course?.banked===true
  road.curvature=race.curvature
  if(banked)orbitalContact(course,p,road)
  else if(course){
    road.slope=course.grade(s)
    road.vertical=course.vertical(s)
  }
  // Low-speed reverse in solo practice uses a kinematic bicycle. Keep
  // signed travel separate from forward speed and the competitive solver.
  if(course&&road.practice&&!race.match&&!race.openLAN){
    const backing=p.v<.25&&!p.airborne&&command.brake>.55&&!command.throttle&&!command.handbrake
    p.reverseHold=backing?(p.reverseHold||0)+dt:0
    const target=p.reverseHold>.38?5*command.brake:0
    const last=p.reverseSpeed||0
    p.reverseSpeed=Math.max(0,last+Math.max(-10*dt,Math.min(4*dt,target-last)))
    if(p.reverseSpeed>0&&p.s>0){
      const ds=-p.reverseSpeed*dt
      const steer=Math.max(-1,Math.min(1,command.steer||0))
      const turn=ds*(Math.tan(.5*steer)/2.65-race.curvature)
      const yaw=Math.max(-.95,Math.min(.95,p.yaw+turn))
      const advance=ds*Math.cos(yaw)
      // Clip the projected step, not the tyre's path length. Otherwise an
      // angled car keeps approaching the line without ever reaching it.
      if(-advance>=p.s){
        const fraction=p.s/-advance
        p.x+=ds*Math.sin(yaw)*fraction
        p.yaw=Math.max(-.95,Math.min(.95,p.yaw+turn*fraction))
        p.s=p.reverseSpeed=0
      }else{
        p.yaw=yaw
        p.x+=ds*Math.sin(yaw)
        p.s+=advance
      }
      p.v=p.vx=p.heading=p.slip=p.dynamics.longitudinal=p.dynamics.lateral=p.dynamics.yawRate=0
      p.steer=steer
      return
    }
    if(!p.s)p.reverseSpeed=0
  }
  stepVehicle(p,dt,command,race.setup,road)
  // The wheel solver has integrated the displacement using these exact
  // velocities. Landing attenuation happens *after* that integration.
  // Emit a one-tick internal proof only at an actual touchdown; never
  // serialize it or accept it in input/record packets.
  const air=p.airborne,landingV=p.v,landingVX=p.vx
  const setup=hasDrive3Rules(road.version)?race.setup:null
  if(banked)orbitalAir(p,course,road,dt,setup)
  else if(course)passCrest(p,course,s,road,dt,setup)
  if(air&&!p.airborne&&hasCatchRules(road.version))
    return {v:landingV,vx:landingVX,s:p.s,x:p.x}
}

function passCrest(p,course,from,road,dt,setup){
  if(!p.airborne&&p.v>19&&road.vertical*p.v*p.v<-1.08*gravity&&p.dynamics.support<.3){
    p.airborne=true
    p.airV=p.v*road.slope+Math.min(.37,Math.max(0,p.dynamics.heaveRate))
    liftOff(p,Math.atan(road.slope),setup)
  }
  if(p.airborne){
    // The arriving grade affects airborne pitch and landing only; grounded
    // tyres already consumed the departure grade above. Include lift-off ticks.
    const grade=course.grade(p.s)
    p.airY+=course.height(from)-course.height(p.s)+(p.airV-.5*gravity*dt)*dt
    p.airV-=gravity*dt
    airborneRotation(p,dt,p.v,Math.atan(grade))
    if(endTouches(p,setup,p.airY,grade*p.v-p.airV,continuousSupport(road.version))){
      const relative=grade*p.v-p.airV
      if(p.dynamics.airTime>.09)p.landings++
      const retain=1-touchdown(p,relative,p.airPitch,setup,continuousSupport(road.version))
      p.v*=retain
      if(hasContactRules(road.version))p.vx*=retain
      p.airV=p.airY=0
      p.airborne=false
    }
  }else p.airPitch*=Math.exp(-dt*12)
}

const recordGroup=race=>scoreRulesetFor(race)+'-'+(race.handling||'classic')
const recordBook=row=>row&&typeof row==='object'&&!Array.isArray(row)
const needsMerge=row=>!row?.mergedForecasts||!Number.isSafeInteger(row.driftBest)||
  !Number.isSafeInteger(row.arcadeBest)||!Number.isFinite(row.best)
function mergedBest(stat,row,records,group){
  const valid=n=>stat==='best'?Number.isFinite(n)&&n>=0:Number.isSafeInteger(n)&&n>=0
  let high=valid(row?.[stat])?row[stat]:0
  for(const mode of forecasts){
    const value=records?.[group+conditionKey(mode)]?.[stat]
    if(valid(value)&&value>high)high=value
  }
  return high
}
// Diagnostics can show the same legacy score without mutating that save.
export function readArcadeBest(saved,race){
  const group=recordGroup(race),records=recordBook(saved.records)?saved.records:undefined
  const stored=race.handling?records?.[group+'-combined']:saved
  const row=recordBook(stored)?stored:null
  return needsMerge(row)?mergedBest('arcadeBest',row,records,group):row.arcadeBest
}
// Track the selected handling separately. A mid-run change is unranked.
export function recordStore(saved,race){
  const group=recordGroup(race)
  if(!recordBook(saved.records))saved.records={}
  const key=group+'-combined'
  let entryForRun=saved
  if(race.handling){
    const row=saved.records[key]
    entryForRun=recordBook(row)?row:(saved.records[key]={})
  }
  if(needsMerge(entryForRun)){
    for(const stat of ['driftBest','arcadeBest','best'])
      entryForRun[stat]=mergedBest(stat,entryForRun,saved.records,group)
    entryForRun.mergedForecasts=true
  }
  return entryForRun
}
