// A mobile browser can miss several callbacks while the OS captures or
// encodes the screen. Do not feed stale input to a big simulation batch
// on the first frame back. This is free driving only: timed and peer
// clocks retain their existing interruption paths.
export const recoveryGap=.18
export function mobileRideDelta(race,seconds){
  if(!Number.isFinite(seconds)||seconds<recoveryGap||race.match||race.openLAN||
     race.pass||race.course||race.trial||race.ghost||race.lesson||race.cinematic||
     race.daily?.status==='ready'||race.daily?.status==='running'||race.arena?.active||
     race.events?.pulse||race.events?.slalom||race.events?.score)return seconds
  return .05 // at most six 120 Hz physics ticks; no carried debt
}
