// The badge reports the latest real round trip. A room-server heartbeat
// is never a substitute for another player.
export const peerPingFreshMs=8500
export const roomPingIntervalMs=3000
export const seatQuietMs=6000
const maxRoundTrip=30000,windowSize=1+Math.floor(maxRoundTrip/roomPingIntervalMs)

// A new heartbeat does not invalidate the previous one: a delayed reply
// still measures the original round trip. Keep only the bounded window of
// issued probes, and never let an older reply replace a newer seat sample.
export class RoomProbes{
  samples=new Map()
  sent=new Array(windowSize)
  next=0
  #heard=new Map()
  #foregroundAt=-Infinity
  #retireProbes(){
    this.samples.clear()
    this.sent.fill(undefined)
    this.next=0
  }
  foreground(now){
    // A queued pong can be delivered on either side of the wake callback.
    // Time spent suspended isn't network latency or a host-clock sample.
    this.#retireProbes()
    this.#foregroundAt=now
  }
  heard(seat,now){
    // Online supplies the admitted transport seat, never a payload seat.
    if(Number.isInteger(seat)&&seat>0&&seat<=3&&Number.isFinite(now))this.#heard.set(seat,now)
  }
  drop(seat){
    this.samples.delete(seat)
    this.#heard.delete(seat)
  }
  quiet(seats,now){
    // This is a local HUD signal, not a peer timeout. Give an arriving
    // seat and a resumed tab time to receive real traffic.
    let count=0
    for(const seat of seats){
      const last=this.#heard.get(seat)??now
      if(now-Math.max(this.#foregroundAt,last)>seatQuietMs)count++
    }
    return count
  }
  issue(t){
    this.sent[this.next]=t
    this.next=(this.next+1)%windowSize
  }
  reply(seat,t,clock,now){
    if(!Number.isFinite(t)||!Number.isFinite(clock)||!Number.isFinite(now))return
    const ms=now-t,previous=this.samples.get(seat)
    if(ms<0||ms>maxRoundTrip||
        !this.sent.includes(t)||t<=(previous?.t??-Infinity))return
    // A one-sided queue shifts the inferred clock midpoint by half its
    // delay. Only for clock alignment, use the lowest recent RTT. Later
    // samples with an equal/lower RTT supersede older ones for this seat.
    const clocks=previous?.clocks??[]
    while(clocks.length&&(now-clocks[0].at>=peerPingFreshMs||clocks.length>=windowSize))clocks.shift()
    while(clocks.length&&clocks.at(-1).ms>=ms)clocks.pop()
    clocks.push({ms,at:now,offset:clock-t-ms*.5})
    // A queued pong is real RTT, but one observation cannot tell us that
    // regular City poses changed path delay. For City motion only, take
    // the median of up to three consecutive fresh pongs from this seat.
    // On the second pong keep the established path until corroborated.
    const last=isFresh(previous,now)?previous:null
    const priorMs=last?.ms??ms,priorAt=last?.at??-Infinity
    const older=last&&now-last.priorAt<peerPingFreshMs?last.priorMs:priorMs
    const motion=Math.max(Math.min(priorMs,older),Math.min(ms,Math.max(priorMs,older)))
    const sample={t,ms,at:now,offset:clocks[0].offset,clocks,priorMs,priorAt,motion}
    this.samples.set(seat,sample)
    return sample
  }
  startDelay(at,now){
    // Start can arrive between pongs. The cheapest clock at the last
    // reply may have expired since then, even if a newer one is fresh.
    const hostClock=this.samples.get(0)?.clocks.find(c=>isFresh(c,now))
    return hostClock?Math.max(300,Math.min(3500,at-hostClock.offset-now)):2900
  }
  clear(){
    this.#retireProbes()
    this.#heard.clear()
    this.#foregroundAt=-Infinity
  }
}
const measured=ms=>Number.isFinite(ms)&&ms>=0?Math.max(1,Math.round(ms)):null
const isFresh=(sample,now)=>sample&&now>=sample.at&&now-sample.at<peerPingFreshMs
function peerSample(samples,seat,now){
  const sample=samples.get(seat)
  return isFresh(sample,now)?sample:null
}
const fresh=(samples,seat,now)=>measured(peerSample(samples,seat,now)?.ms)
// A host has a separate path to each guest. A guest receives all poses
// through the host, so only its measured host hop can be compensated.
export function cityMotionRtt(samples,seat,host,now){
  const s=peerSample(samples,host?seat:0,now)
  // If only the newest observation is still fresh, do not extrapolate
  // with an estimate based on a predecessor from before the gap.
  return s&&now-s.priorAt<peerPingFreshMs?s.motion:s?.ms??0
}
export function posePeerRtt(samples,seat,host,now){
  return peerSample(samples,host?seat:0,now)?.ms??0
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
  let worst=null,sampled=0
  for(const seat of seats){
    const ms=fresh(samples,seat,now)
    if(ms!==null){worst=Math.max(worst??0,ms);sampled++}
  }
  return {target:'max',ms:worst,sampled,total:seats.length}
}
