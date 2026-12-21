import {routeFromPose} from '../mountain-contract.js'
import {isSoloNitroPractice} from '../nitro-practice.js'
import {savedVista} from './pockets.js'

export function cityParkingPose(ride){
  const p=ride?.player
  if(!ride?.city||!p||isSoloNitroPractice(ride)||ride.arena?.active||p.prototype||p.airborne||ride.daily||
    !Number.isFinite(p.x+p.z+p.altitude+p.azimuth))return null
  const pose={x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,spot:ride.lastStop,ridge:p.ridge,climb:p.climb}
  const layout=routeFromPose(p.ridge)?.layout
  if(layout>1)pose.layout=layout
  if(!p.ridge&&savedVista(ride.lastStop,ride.lastVista))pose.vista=ride.lastVista
  return pose
}

const keys=['x','z','altitude','azimuth','spot','ridge','climb','layout','vista']
const samePose=(a,b)=>keys.every(key=>a[key]===b[key])

// Pausing, closing and backgrounding can see the same settled pose. Keep one
// durable receipt per pose, not one per browser event, without suppressing a
// retry after unavailable storage or a changed paused/linked ride.
export function createCityParkingSave(saved,write){
  let durable
  return ride=>{
    const pose=cityParkingPose(ride)
    if(!pose||durable&&saved.cityPark===durable&&samePose(durable,pose))return false
    saved.cityPark=pose
    if(write()===true)durable=pose
    return true
  }
}
