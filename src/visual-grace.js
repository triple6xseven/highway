// Rewinding/Recover grants real contact protection, not a damage flash.
// Presentation-only ownership: no save, replay or network shape changes.
const quiet=new WeakSet()
export function repositionGrace(car,seconds){
  car.invulnerable=seconds
  quiet.add(car)
}
export function damageFlicker(car,reduced){
  if(quiet.has(car)){
    if(car.invulnerable>0&&!(car.impact>0))return false
    quiet.delete(car) // an actual impact keeps the ordinary hit feedback
  }
  return !reduced&&car.invulnerable>0&&Math.cos(car.invulnerable*25)<-.47
}
