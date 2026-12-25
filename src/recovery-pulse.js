// Optical only: time remaining in seconds. No input, permission, warp, score,
// sound or callback is derived from this data. No timer or list per frame.
export const recoveryLifetime=.9
const ttl=900,base=1024,maximum=0x7fffffff

export function startRecovery(p){
  p.recoveryPulse=(p.recoveryPulse||0)+1
  p.recoveryFx=recoveryLifetime
}
export function stepRecovery(p,dt){
  if(p.recoveryFx>0)p.recoveryFx=Math.max(0,p.recoveryFx-dt)
}
// Older peers ignore this optional integer. Repeat during the short
// visibility window so losing the first replaceable pose is harmless.
export function putRecovery(packet,p){
  if(!p.recoveryFx)return
  const left=Math.round(p.recoveryFx*1000),id=p.recoveryPulse
  if(left>0&&left<=ttl&&Number.isSafeInteger(id)&&id>0&&id<=maximum)
    packet.halo=id*base+left
}
export function takeRecovery(link,input,now,relay){
  if(!Number.isSafeInteger(input)||input<base+1||input>maximum*base+ttl)return
  const id=Math.floor(input/base),left=input%base
  if(!left||left>ttl||id<(link.haloId||0))return
  // Repeated/delayed copies of the same pulse may shorten the estimate,
  // never extend its lifetime. Don't forward an already expired pulse.
  if(id===link.haloId)link.haloUntil=Math.min(link.haloUntil,now+left)
  else{link.haloId=id;link.haloUntil=now+left}
  sampleRecovery(link,now)
  if(relay&&link.remote.recoveryFx>0)relay.halo=id*base+Math.ceil(link.remote.recoveryFx*1000-.000001)
}
export function sampleRecovery(link,now){
  if(link.haloId)link.remote.recoveryFx=Math.min(ttl,Math.max(0,link.haloUntil-now))*.001
}
