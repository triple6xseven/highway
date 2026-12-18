import {districtName} from './atlas.js'
import {mapPoint,ridgeOf} from './climbs.js'

export const metres=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m'

export function driverReady(driver,now){
  return !!driver?.previous&&now-driver.lastReceived<1550&&Number.isFinite(driver.gap)
}

export function driverLocation(d,at=mapPoint(d.remote)){
  return metres(d.gap)+' · '+(d.away?'Paused':ridgeOf(d.remote)?.name??districtName(at.x,at.z))
}

// Both panels delegate placement and permissions to the same live match.
// Never report a remote arrival before the host finds a free position.
export function regroup(g,seat,bring){
  if(!g?.match?.meet(g,seat,bring))return 'No clear space yet. Try again in a moment.'
  if(bring)return seat===-1?'Crew called to your car.':'Driver called to your car.'
  return 'Finding space beside the driver…'
}
