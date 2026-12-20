import {presetName} from './physics/version.js'
import {sharedPassCount} from './touge-track.js'

// A single driver preference is used by solo and instant LAN rides. A custom
// lobby owns its rules separately. Classic needs a road with lane assistance.
export function loadDriveProfile(saved){
  saved.quickMode=['solo','global'].includes(saved.quickMode)?saved.quickMode:'lan'
  saved.adrenaline=saved.adrenaline===true
  saved.cityDownhill=saved.cityDownhill===true&&!saved.adrenaline
  const legacy=saved.cityHandling
  saved.handling=['sport','classic','pro'].includes(saved.handling)?saved.handling:legacy==='pro'?'pro':'sport'
  if(saved.handling==='classic'&&legacy==='pro')saved.freeHandling='pro'
  delete saved.cityHandling
}
export function selectHandling(saved,value){
  saved.handling=presetName(value)
  // Retain the last free-steering profile when revisiting Classic.
  if(saved.handling!=='classic')saved.freeHandling=saved.handling
}
export function handlingFor(saved,length){
  if(length===-5&&saved.adrenaline)return 'adrenaline'
  if(length===-5&&saved.cityDownhill)return 'downhill'
  const choice=presetName(saved.handling)
  if(choice==='classic'&&[-5,-4,-3].includes(length))return saved.freeHandling==='pro'?'pro':'sport'
  return choice
}

export function quickRules(saved,length){
  // Instant sessions never inherit a custom match's map, restrictions or
  // collision switch. Each driver may use their own setup on open maps.
  return {length,...(length===-4&&Number.isInteger(saved.mountainPass)&&saved.mountainPass>0&&saved.mountainPass<sharedPassCount?{pass:saved.mountainPass}:{}),abyss:saved.abyss,challenge:false,
    direction:length===-4&&saved.passDirection===-1?-1:1,weather:saved.weather,
    physics:length===-2||length===-5?'personal':handlingFor(saved,length)}
}
