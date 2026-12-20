// Display semantics only. Leave raw RTT/clock offset available to drive
// code; a room-server heartbeat is never a substitute for another player.
export const peerPingFreshMs=8500
const measured=ms=>Number.isFinite(ms)&&ms>=0?Math.max(1,Math.round(ms)):null
function fresh(samples,seat,now){
  const sample=samples.get(seat)
  return sample&&now>=sample.at&&now-sample.at<peerPingFreshMs?measured(sample.ms):null
}
export function readRoomLatency(peer,friend,openHost,host,samples,now){
  if(!peer)return {target:'',ms:null}
  if(!friend){
    if(openHost&&peer.hasHub)return {target:'hub',ms:measured(peer.hubPing)}
    return {target:'',ms:null}
  }
  if(!host)return {target:'host',ms:fresh(samples,0,now)}
  if(!peer.multi)return {target:'peer',ms:fresh(samples,1,now)}
  const seats=peer.seats
  if(seats.length<2)return {target:'peer',ms:fresh(samples,peer.primary,now)}
  let worst=null
  for(const seat of seats){
    const ms=fresh(samples,seat,now)
    if(ms!==null)worst=Math.max(worst??0,ms)
  }
  return {target:'max',ms:worst}
}
