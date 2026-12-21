import {wrap} from './atlas.js'
import {isSoloNitroPractice} from '../nitro-practice.js'
import {planScenicStreetRoute,ScenicStreetGuide} from './scenic-route.js'
import {canFollowSouthLoop} from './south-loop-guide.js'

// The stopping point is on the public avenue, not on the apron or ramp.
// The landmark sits on the east side of this street.
export const starterLandmark=Object.freeze({title:'Glassline Court',x:480,z:154})
export const starterPassId='ridge5'
const distance=p=>Math.hypot(wrap(p.x-starterLandmark.x),wrap(p.z-starterLandmark.z))

export function canFollowStarter(g){
  if(!canFollowSouthLoop(g)||isSoloNitroPractice(g)||g.cinematic||g.player.alive===false)return false
  const e=g.events
  // The default Glassline goal is just a compass target. These fields
  // mark a run actually in progress; don't overwrite its HUD or score.
  return !e?.enabled||!(e.pulse||e.slalom||e.score||e.crests||e.trail||e.chime||e.glass||
    e.flightOK||e.keep||e.lyra||e.choir||e.roofs)
}

export function canStartStarter(g){
  if(!canFollowStarter(g)||g.player.airborne)return false
  const p=g.player,dz=wrap(p.z-starterLandmark.z)
  return Math.abs(wrap(p.x-starterLandmark.x))<8&&dz>=16&&dz<=102
}

export function createStarterDrive(g){
  if(!canStartStarter(g))return null
  const points=planScenicStreetRoute(g.player,starterLandmark)
  return points?new StarterDrive(g,points):null
}

class StarterDrive{
  phase='following'
  near=false
  constructor(g,points){
    this.guide=new ScenicStreetGuide(starterLandmark,points,g.warps)
  }
  get message(){
    if(this.near)return 'Ease below 20 km/h by the canopy'
    return this.guide.instruction==='Vista entry'?'Stay on this avenue · Slow by the glass canopy':this.guide.instruction
  }
  update(g,driving){
    if(!canFollowStarter(g)||g.warps!==this.guide.warps)return 'cancelled'
    const p=g.player
    if(this.phase==='ready')return distance(p)<=35?'ready':'cancelled'
    if(!driving||p.airborne)return 'following'
    const result=this.guide.update(p,g.warps)
    if(result==='off-route'||result==='cancelled')return result
    this.near=result==='arrived'
    if(this.near&&Math.abs(p.v)<5.5){
      this.phase='ready'
      return 'arrived'
    }
    return 'following'
  }
}
