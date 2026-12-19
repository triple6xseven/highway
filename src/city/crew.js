import {rendezvous} from './session.js'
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
  const d=g?.localRiders?.find(p=>p.remoteSeat===seat)
  if(d&&(d===g.sideDriver||d===g.secondGuest)){
    const driver=bring?g.companion:g,other=bring?g.player:d.remote,now=performance.now()
    if(!driver||bring&&d!==g.sideDriver||!driverReady(d,now)||g.arena?.active)return 'Driver unavailable.'
    const occupied=g.localRiders.map(r=>r.remote).filter(p=>p!==driver.player)
    const point=rendezvous(other,occupied,g.trafficFlow.clock)
    if(!point||!driver.travel(driver.lastStop,seat,point))return 'No clear space yet. Try again in a moment.'
    if(driver.match){
      driver.match.localSafeUntil=now+1250
      driver.match.onMove?.()
    }
    return bring?'Regrouped at your car.':'Joined '+d.friend.nick+'.'
  }
  if(!g?.match?.meet?.(g,seat,bring))return 'No clear space yet. Try again in a moment.'
  if(bring)return seat===-1?'Crew called to your car.':'Driver called to your car.'
  return 'Finding space beside the driver…'
}
