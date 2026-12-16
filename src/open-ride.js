// Public pair rides are opt-in. The selected card identifies the ride, but
// never grants a score, a starting speed or authority to run a race.
import { travelLimit } from './physics/version.js'
export const openVersion=1
const uint=n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff
export function openCard(card){
  return card?.openRide===openVersion && uint(card.rideId) && ([-1,-2,-5].includes(card.rules?.length)||card.rules?.length===-4&&!card.rules.challenge)
}
// Open rides only. A highway's starting world is part of the map.
export function sameRide(card,wanted){
  if(!openCard(card)||card.rules.length!==wanted.length||card.rules.challenge)return false
  if(card.size!=null&&card.size!==1)return false
  if(wanted.length===-4)return card.rules.direction===wanted.direction&&(card.rules.pass??0)===(wanted.pass??0)
  if(wanted.length===-2||wanted.length===-1)return card.rules.abyss===wanted.abyss
  return true
}
export function liveSnapshot(id,race){
  const {s,v,x}=race.player
  return {type:'live',id,time:race.time,s,v,x}
}
export function validSnapshot(data,id,physics){
  const speed=travelLimit(physics)
  return uint(id)&&data?.id===id&&[data.s,data.time,data.v,data.x].every(Number.isFinite)&&
    data.time>=0 && data.time<=86400 && data.s>=0 && data.s<=data.time*speed+4 &&
    data.s<=4e6 && data.v>=0 && data.v<=(speed===86?85:speed) && Math.abs(data.x)<=16
}
export function placeGuest(race,start){
  if(!validSnapshot(start,race.seed,race.match.rules.physics))throw new Error('Invalid live ride position')
  if(race.match.arcade)race.joinRide(start,start.time)
  else{
    race.time=start.time
    race.player.s=Math.max(0,start.s-9)
    race.player.x=start.x<0?1.9:-1.9
    race.player.v=Math.max(race.handling?0:5,Math.min(48,start.v))
    if(race.judge){race.judge.s=race.player.s;race.judge.x=race.player.x}
    if(race.course)race.curvature=race.course.curvature(race.player.s)
  }
  Object.assign(race.match.remote,{s:start.s,x:start.x,v:start.v})
  race.match.remoteDistance=start.s
}
