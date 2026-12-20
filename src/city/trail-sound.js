import {trailAt} from './trails.js'

// Rolling surfaces in the existing tyre band: coarse, broken cinders;
// subdued damp soil; light, continuous sand. No tyre or terrain state changes.
const tones={
  cinder:{level:.079,base:729,wind:11,spacing:.72,pulse:.23},
  orchid:{level:.052,base:472,wind:7,spacing:.48,pulse:.12},
  siren:{level:.060,base:1094,wind:10,spacing:.29,pulse:.036}
}

// p.loose is already feathered out on paved crossings and trail edges by
// the authoritative tyre contacts. Add only sound to grounded trail travel.
export function trailTyre(player,pitch,volume,out){
  const v=player.v
  if(!(player.loose>0&&v>4)||player.airborne||player.airY>.14||player.ridge||
    player.prototype>1||!Number.isFinite(player.x+player.z+v))return false
  const trail=trailAt(player.x,player.z)
  if(!trail)return false
  const tone=tones[trail.id]
  if(!tone)return false
  const tread=Math.min(1,player.loose)*Math.min(1,(v-4)/18)
  const chatter=1+tone.pulse*Math.sin((trail.z-player.z)*tone.spacing)
  // Under hard slip the original tyre pitch and intensity dominate.
  const roll=tone.level*tread*chatter*(1-.64*Math.min(1,Math.max(0,volume)/.15))
  const blend=roll/(roll+Math.max(0,volume)*1.5+.001)
  out.pitch=pitch+(tone.base+tone.wind*Math.min(37,v)-pitch)*blend
  out.volume=volume+roll
  return true
}
