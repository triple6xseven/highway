import {eventById,wrap} from './atlas.js'
import {ridgeOf,sideAt} from './climbs.js'
import {ScenicStreetGuide,planScenicStreetRoute} from './scenic-route.js'

class PassStreetLeg extends ScenicStreetGuide{
  get arrivalRadius(){return 6}
  get groundArrival(){return true}
  get instruction(){return this.next>=this.points.length-1?'Reach the pass turnoff':super.instruction}
}

// The original drive-to-pass staging point is on the crossing street, 15m
// short of the portal. The guide stops there; it never drives the mountain
// or changes the existing portal, Summit, timing, or discovery rules.
export function passStreetEntry(gate){
  const spot=eventById[gate?.id]
  return gate&&spot?.climb===gate?spot:null
}

function plan(game,gate){
  const points=planScenicStreetRoute(game.player,passStreetEntry(gate))
  return points&&new PassStreetLeg(gate,points,game.warps)
}

function onMouthApron(p,gate){
  if(!gate)return false
  const d=wrap(p.z-gate.z)*gate.dir
  const cross=wrap(passStreetEntry(gate).z-gate.z)*gate.dir
  return d>cross+5&&d<=0&&Math.abs(wrap(p.x-gate.x))<sideAt(0)+1
}

export class PassStreetApproach{
  constructor(gate,leg,origin){this.gate=gate;this.leg=leg;this.origin=origin}
  get arrival(){return 'Pass turnoff · Turn '+(this.gate.dir<0?'north ↑':'south ↓')+' into the marked entrance'}
  update(game){
    const p=game.player
    if(p.ridge===this.gate.pose)return 'entered'
    if(p.prototype)return 'cancelled'
    if(this.leg)return this.leg.update(p,game.warps)
    if(p.ridge){this.origin=ridgeOf(p)??this.origin;return 'queued'}
    // The ridge flag clears at the mouth, still 15m before the avenue.
    // Wait inside that short known apron; don't prematurely reject an
    // ordinary descent or re-run the full street search every frame.
    if(p.airborne||onMouthApron(p,this.origin))return 'queued'
    this.leg=plan(game,this.gate)
    return this.leg?'plotted':'unavailable'
  }
}

export function createPassStreetApproach(game,gate){
  const p=game?.player
  if(!game?.city||!p||p.prototype||!passStreetEntry(gate)||p.ridge===gate.pose)return null
  const leg=p.ridge?null:plan(game,gate)
  return p.ridge||leg?new PassStreetApproach(gate,leg,ridgeOf(p)):null
}
