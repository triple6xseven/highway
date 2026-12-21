// The existing two seconds of motor noise also provide the excitation
// for thunder. Each roll decays below audibility before the next cell.
// No room impulses, network audio, timers or new sample buffers.
export function makeThunder(ctx,noise,bus){
  let struck=0
  const tails=new Set()
  function thunder(w){
    if(!w?.bolt||!w.thunder||struck===w.bolt||w.boltAge<w.delay||w.boltAge>w.delay+.36)return false
    struck=w.bolt
    const t=ctx.currentTime+.008
    const far=(w.delay-.54)/1.56
    const level=w.thunder*w.weight*(1-.46*far)
    const pan=Math.sin(w.direction)*.47
    function roll(offset,length,attack,hz,tail,amplitude,rate,stereo){
      const crack=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      const a=t+offset
      crack.buffer=noise
      crack.loop=true
      crack.playbackRate.value=rate
      filter.type='lowpass'
      filter.Q.value=1.5
      filter.frequency.setValueAtTime(hz,a)
      filter.frequency.exponentialRampToValueAtTime(tail,a+length*.54)
      gain.gain.setValueAtTime(.0001,a)
      gain.gain.exponentialRampToValueAtTime(Math.max(.0001,level*amplitude),a+attack)
      gain.gain.exponentialRampToValueAtTime(.0001,a+length)
      crack.connect(filter).connect(gain)
      const side=ctx.createStereoPanner?.()
      if(side){
        side.pan.setValueAtTime(stereo,a)
        side.pan.linearRampToValueAtTime(-.45*stereo,a+length)
        gain.connect(side).connect(bus)
      }else gain.connect(bus)
      function release(){
        tails.delete(cancel)
        crack.disconnect()
        filter.disconnect()
        gain.disconnect()
        side?.disconnect()
      }
      function cancel(){
        crack.onended=null
        try{crack.stop()}catch{}
        release()
      }
      crack.onended=release
      tails.add(cancel)
      crack.start(a,(w.weight+offset*2.7)%noise.duration)
      crack.stop(a+length+.02)
    }
    roll(0,.61,.009,3300-2320*far,190,.48,1.08,pan)
    roll(.026,2.2,.065,430,67,1.8,.72,pan*.45)
    roll(.21+.11*far,3.8,.21,219,45,1.1,.41,-pan)
    roll(.88+.21*far,3.4,.28,132,52,.67,.29,pan*.7)
    return true
  }
  thunder.cancel=()=>{for(const cancel of tails)cancel()}
  return thunder
}
