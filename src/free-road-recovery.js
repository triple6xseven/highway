import {Arcade} from './arcade.js'
import {Drift} from './drift.js'
import {resetRoadCar} from './ride-contact.js'

// Recovery in an ordinary solo free ride is not a race restart, a rewind
// or a network travel grant. Passes and City keep their own validators.
export function freeRoadRecovery(g,paired=false){
  return !!(g?.player?.alive&&(g instanceof Arcade||g instanceof Drift)&&!g.city&&!g.course&&!g.pass&&
    !g.player.prototype&&!g.trial&&!g.lesson&&!g.match&&!g.openLAN&&(!g.duel||g.lanFallback===true)&&!paired)
}
const lanes=[1.9,-1.9,5.7,-5.7,9.5,-9.5,13.3,-13.3]
const previous=new WeakMap()
export function recoverFreeRoad(g,paired=false){
  if(!freeRoadRecovery(g,paired))return false
  if(g.player.airborne)return 'Land before resetting'
  // Repeated taps must not renew the re-entry shield continuously.
  if(g.time<(previous.get(g)??-Infinity)+2)return 'Already back on the road'
  let lane
  if(g instanceof Arcade){
    const {x,s}=g.player,side=Math.sign(x)||1
    for(const centre of lanes){
      const target=centre*side
      if(!g.traffic.some(c=>Math.abs(c.x-target)<2.5&&c.s-s<6.5&&c.s-s> -6.5-Math.max(0,c.v)*.5)){
        lane=target;break
      }
    }
    if(lane===undefined)return 'Wait for a clear lane'
  }
  resetRoadCar(g,lane)
  previous.set(g,g.time)
  return true
}
