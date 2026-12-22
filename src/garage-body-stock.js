import {kitValue} from './body-kit.js'

// Only the equipped code belongs on the car, in ghosts and in network poses.
// A spare is local Garage state; an old save is not modified just by viewing it.
const kitStash=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value:null
export function spareBodyKit(saved){
  const spares=kitStash(saved.garageSpareKits)
  return spares&&Object.hasOwn(spares,saved.variant)?kitValue(spares[saved.variant]):0
}
function remember(saved,kit){
  const spares={...kitStash(saved.garageSpareKits)}
  if(kit)spares[saved.variant]=kit
  else delete spares[saved.variant]
  if(Object.keys(spares).length)saved.garageSpareKits=spares
  else delete saved.garageSpareKits
}
export function toggleBodyStock(saved){
  const tune=saved.tunes[saved.variant],kit=kitValue(tune.kit),spare=spareBodyKit(saved)
  if(!kit&&!spare)return false
  remember(saved,kit)
  tune.kit=kit?0:spare
  return true
}
export function equipBodyKit(saved,next){
  const tune=saved.tunes[saved.variant]
  // Tapping an already equipped individual part is not abandoning the spare.
  if(tune.kit===next)return
  if(spareBodyKit(saved))remember(saved,0)
  tune.kit=next
}
