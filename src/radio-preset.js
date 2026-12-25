import {radioStations} from './radio-stations.js'

// Missing preset = remember off. The empty string is a valid, explicit choice:
// use the game's local soundtrack (saved.track), even when there is no network.
// saved.station is the effective station for this visit, not a stored decision.
const valid=id=>typeof id==='string'&&(id===''||Object.hasOwn(radioStations,id))

export function radioPreset(saved){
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
