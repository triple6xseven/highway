// Presentation only: one exact reference from the fixed-step takeoff.
// Nothing is added to the simulated car, network snapshot or recording.
const takeoffs=new WeakMap()
const windowSeconds=.14

function correction(launch,time){
  const u=(time-launch.at)/windowSeconds
  if(!(u>=0&&u<1))return 0
  const remaining=1-u
  return launch.offset*remaining*remaining*(1+2*u)
}
export function cityTakeoffPose(game,time=game.time){
  const launch=takeoffs.get(game),p=game.player
  if(!launch||launch.warp!==game.warps||launch.player!==p||p.prototype||p.ridge)return null
  return time>=launch.at&&time-launch.at<windowSeconds?launch:null
}
export function markCityTakeoff(game,dt){
  const p=game.player
  if(p.prototype||p.ridge)return
  const previous=game.time-dt,prior=cityTakeoffPose(game,previous)
  const offset=p.airPitch+(prior?correction(prior,previous):0)-p.grade
  if(offset)takeoffs.set(game,{player:p,warp:game.warps,at:game.time,offset})
  else if(prior)takeoffs.delete(game)
}
export function cityBodyPitch(game,launch){
  const pitch=game.player.airPitch
  const bias=launch&&launch===cityTakeoffPose(game)?correction(launch,game.time):0
  return bias?pitch+bias:pitch
}
