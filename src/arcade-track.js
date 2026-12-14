// Position along the road in metres. The same profile feeds the vehicle
// and the renderer so suspension loads match the crests visible ahead.
export const gravity=21
// The middle four lanes join the highway through the service gate.
export const belowDeck=car=>car.s<28&&car.lane>=2&&car.lane<=5
export function arcadeHeight(s){
  return 8.6*Math.sin(s*.018-.6)+4.9*Math.sin(s*.033+.7)+12*Math.cos(s*.0087)
}

// airV is vertical speed in the world. The clearance underneath the car
// also changes with the road height as it travels over a crest.
export function predictLift(car,lead){
  if(!lead||!Number.isFinite(car.airV))return car.airY
  const g=car.dynamics?.flightGravity||car.flightGravity||gravity
  const rise=car.airV*lead-.5*g*lead*lead
  return Math.max(0,car.airY+rise+arcadeHeight(car.s)-arcadeHeight(car.s+car.v*lead))
}
