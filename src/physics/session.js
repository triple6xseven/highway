import { arcadeHeight } from '../arcade-track.js'
import { initVehicle, stepVehicle } from './vehicle.js'
import { getSetup, validateTuning } from './profiles.js'
import { createJudge } from './drift-score.js'
import { firstRuleset, presetName, ruleset, rulesetFor } from './version.js'

const fraction=value=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):1

// Only reconstruct configuration from the registry. Never hydrate executable
// setup fields or torque tables from local storage or an incoming packet.
export function configureDrive(race,preset,tuning,analog={},version=ruleset){
  if(presetName(preset)==='classic'||race.duel||race.match||race.trial||race.roads)return false
  const p=race.player
  const tune=validateTuning(tuning)
  const setup=getSetup(p.variant,tune)
  const road={preset,curvature:0,slope:0,vertical:0,grip:1,
    speedAssist:fraction(analog.speedAssist),lockAssist:fraction(analog.lockAssist),
    counterAssist:fraction(analog.counterAssist)}
  Object.defineProperties(race,{
    handling:{value:preset}, setup:{value:setup}, tune:{value:tune}, surface:{value:road}
  })
  if(!('empty' in p)){p.empty=false;p.tank=1}
  initVehicle(p)
  if(version===ruleset && 'bestChain' in race)race.judge=createJudge(p)
  return true
}

export function driveConfig(race){
  if(!race.handling)return null
  const {speedAssist,lockAssist,counterAssist}=race.surface
  return {version:rulesetFor(race),preset:race.handling,tune:race.tune,speedAssist,lockAssist,counterAssist}
}
export function restoreDrive(race,config){
  if(![firstRuleset,ruleset].includes(config?.version)||(config.tune!==null&&!validateTuning(config.tune)))return false
  for(const name of ['speedAssist','lockAssist','counterAssist']){
    if(fraction(config[name])!==config[name])return false
  }
  return configureDrive(race,config.preset,config.tune,config,config.version) && config.version===rulesetFor(race)
}

export function driveArcade(race,dt,command){
  const road=race.surface,p=race.player
  const centre=arcadeHeight(p.s),before=arcadeHeight(p.s-1),after=arcadeHeight(p.s+1)
  road.slope=(after-before)*.5
  road.vertical=before+after-2*centre
  p.crestLoad=-road.vertical*p.v*p.v
  stepVehicle(p,dt,command,race.setup,road)
  return road.slope
}
export function driveCourse(race,dt,command){
  race.surface.curvature=race.curvature
  if(race.course){
    race.surface.slope=race.course.grade(race.player.s)
    race.surface.vertical=race.course.vertical(race.player.s)
  }
  stepVehicle(race.player,dt,command,race.setup,race.surface)
}

// Personal records are partitioned by handling and ruleset. LAN, ghosts
// and Race continue using their original, fixed rules.
export function recordStore(saved,race){
  if(!race.handling)return saved
  const key=rulesetFor(race)+'-'+race.handling
  if(!saved.records||typeof saved.records!=='object'||Array.isArray(saved.records))saved.records={}
  const entry=saved.records[key]
  if(!entry||![entry.driftBest,entry.arcadeBest].every(n=>Number.isSafeInteger(n)&&n>=0)){
    saved.records[key]={driftBest:0,arcadeBest:0}
  }
  return saved.records[key]
}
