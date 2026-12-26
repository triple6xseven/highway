import {radioStations} from './radio-stations.js'

// Missing preset = remember off. The empty string is a valid, explicit choice:
// use the game's local soundtrack (saved.track), even when there is no network.
// saved.station is the effective station for this visit, not a stored decision.
// Only explicitly retired channels are migrated. A corrupted or future ID
// keeps the existing unknown-preset behavior; the empty string is intentional.
const retired=new Set(['iron-circuit','black-signal','ghost-port','sunset-relay',
  'violet-coast','neon-horizon','lunar-drive','afterhours-bay','drift-pulse',
  'apex-current','redline-signal','midnight-boost','asphalt-velocity'])
export function retiredRadioMigration(saved){
  const patch={}
  for(const key of ['radioPreset','station'])if(retired.has(saved?.[key]))patch[key]='chillsynth'
  if(retired.has(saved?.track))patch.track='classic'
  return patch
}
const valid=id=>typeof id==='string'&&(id===''||Object.hasOwn(radioStations,id))

export function radioPreset(saved){
  Object.assign(saved,retiredRadioMigration(saved))
  const remembering=()=>valid(saved.radioPreset)
  let chosen=remembering(),inOrbit=false,beforeOrbit
  saved.station=chosen?saved.radioPreset:'chillsynth'
  return {
    remembering,
    choose(id){
      if(!valid(id))return
      chosen=true
      beforeOrbit=undefined
      saved.station=id
      if(remembering())saved.radioPreset=id
    },
    toggleMemory(){
      if(remembering())delete saved.radioPreset
      else{
        saved.radioPreset=saved.station
        chosen=true
        beforeOrbit=undefined
      }
    },
    orbital(active){
      if(active===inOrbit)return
      inOrbit=active
      if(active&&!chosen){
        beforeOrbit=saved.station
        saved.station='ebsm'
      }else if(!active&&beforeOrbit!==undefined){
        saved.station=beforeOrbit
        beforeOrbit=undefined
      }
    }
  }
}
