import {profiles} from './physics/profiles.js'

// A short, original contact impulse, not a pitched note. Two tyre/axle
// loads excite different parts of the wheel house and floor; the softer,
// later pulse is suspension compression, not the sound of a second jump.
// Bake the damped resonances only once per context (split seats share it).
const buffers=new WeakMap()
const rate=16000,length=4800
function impulse(ctx){
  let buffer=buffers.get(ctx)
  if(buffer)return buffer
  buffer=ctx.createBuffer(1,length,rate)
  const pcm=buffer.getChannelData(0)
  function mode(start,hz,decay,gain,attack){
    const w=2*Math.PI*hz/rate,r=Math.exp(-1/(rate*decay))
    const a=2*r*Math.cos(w),b=r*r,step=1/(rate*attack)
    let prev=0,y=Math.sin(w),ramp=0
    for(let i=Math.round(start*rate);i<pcm.length;i++){
      ramp=Math.min(1,ramp+step)
      pcm[i]+=y*gain*ramp*ramp*(3-2*ramp)
      const next=a*y-b*prev;prev=y;y=next
    }
  }
  mode(0,164,.023,.34,.0028)
  mode(.003,278,.015,.15,.002)
  mode(.009,93,.054,.48,.008)
  mode(.015,187,.039,.25,.005)
  mode(.027,126,.042,.28,.009)
  mode(.047,69,.063,.45,.014)
  mode(.055,213,.035,.16,.012)
  mode(.079,104,.048,.19,.012)
  for(let i=Math.max(0,pcm.length-320);i<pcm.length;i++)pcm[i]*=(pcm.length-1-i)/320
  buffers.set(ctx,buffer)
  return buffer
}

export function makeLandingSound(ctx,bus,tread,envelope){
  const buffer=impulse(ctx)
  const shots=new Set()
  let eligible=-Infinity
  function stop(){
    for(const shot of shots)shot()
    eligible=-Infinity
  }
  function play(t,p,rain=0){
    // Consume every event counter at the caller; never double-tap the
    // chassis on a rapid bounce. Don't turn an explicit feather touch into
    // a full-height drop just because its measured closing speed is zero.
    if(t<eligible)return false
    const speed=p.dynamics?.touchSpeed
    const closing=Number.isFinite(speed)?speed:Math.min(11,2+(p.flight||0)*4)
    if(closing<.65)return false
    eligible=t+.16
    const strength=Math.min(1,(closing-.55)/12)
    const car=profiles[p.variant]||profiles[0]
    const mass=Math.max(.78,Math.min(1.25,car.mass/1450))
    const gravel=Math.max(0,Math.min(1,p.loose||0)),wet=Math.max(0,Math.min(1,rain||0))
    // The dry pressure slap stays short. Loose ground dulls that edge;
    // damp asphalt adds a little tread wash rather than a second splash.
    tread.pitch.cancelScheduledValues(t)
    tread.volume.cancelScheduledValues(t)
    const cut=(780+640*strength)*(1-.42*gravel+.12*wet)
    tread.pitch.setValueAtTime(cut,t)
    tread.pitch.exponentialRampToValueAtTime(190+105*gravel,t+.067)
    envelope(tread.volume,t,(.065+.58*strength)*(1-.36*gravel+.12*wet),.014+.012*strength+.008*wet,.0045)
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=buffer
    if(source.playbackRate)source.playbackRate.value=(1.03-.095*strength)*(1.12-.12*mass)*(1-.06*gravel)
    gain.gain.value=(.012+.46*strength)*Math.sqrt(mass)*(1-.16*gravel)
    source.connect(gain);gain.connect(bus)
    function release(){
      shots.delete(cancel)
      source.disconnect();gain.disconnect()
    }
    function cancel(){
      source.onended=null
      try{source.stop()}catch{}
      release()
    }
    source.onended=release
    shots.add(cancel)
    source.start(t)
    return true
  }
  return {play,stop}
}
