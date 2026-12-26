import {passIndexFromPose,cityMountainThreshold} from './mountain-contract.js'

// Native City gates and standalone passes share immutable route identities.
// A gate mouth is still a street until the existing mountain view handoff.
export function activePassIndex(race){
  if(race?.city){
    const p=race.player
    return p?.climb>cityMountainThreshold?passIndexFromPose(p.ridge):-1
  }
  return race?.course?.index??-1
}
export const basslineRide=race=>activePassIndex(race)===16

// Do not retune radio or release/create analyser resources on every RAF.
// The route owner changes only at an actual entry, exit or phase transition;
// radioPreset itself preserves explicitly selected stations and memory.
export function passRadioOwner(streams){
  let ambient,reactive
  return (race,phase)=>{
    const index=activePassIndex(race)
    const nextAmbient=(phase==='drive'||phase==='pause'||phase==='passResult')&&index>=14&&index<=16
    const nextReactive=phase==='drive'&&index===16
    let changed=false
    if(ambient!==nextAmbient){ambient=nextAmbient;streams.orbital(ambient);changed=true}
    if(reactive!==nextReactive){reactive=nextReactive;streams.reactive(reactive);changed=true}
    return changed
  }
}
