// A passive, route-scoped tap of an already authorized audio graph.
// Never opens a decoder, creates an oscillator or resumes an AudioContext.
// Only compact, ephemeral display metrics leave this module.
export const spectrumBands=16
export const spectrumInterval=1000/25
const fftSize=2048
const clamp=n=>Math.min(1,Math.max(0,n))
const loHz=32,hiHz=12_000

// Frequency bands are log-spaced, at the actual AudioContext sample rate.
// At low bins a very narrow log band can share a bin, but never samples
// DC or ventures outside Nyquist. The bass range is kept independent.
export function spectrumLayout(rate,count){
  const hz=rate/(count*2)
  const bounds=new Uint16Array(spectrumBands*2)
  for(let i=0;i<spectrumBands;i++){
    const low=loHz*(Math.min(hiHz,rate*.48)/loHz)**(i/spectrumBands)
    const high=loHz*(Math.min(hiHz,rate*.48)/loHz)**((i+1)/spectrumBands)
    const from=Math.min(count-1,Math.max(1,Math.floor(low/hz)))
    const to=Math.min(count,Math.max(from+1,Math.ceil(high/hz)))
    bounds[2*i]=from
    bounds[2*i+1]=to
  }
  return {bounds,bassLow:Math.min(count-1,Math.max(1,Math.ceil(43/hz))),
    bassHigh:Math.min(count,Math.max(2,Math.ceil(185/hz)))}
}
function energy(bins,from,to){
  let sum=0
  for(let i=from;i<to;i++){
    // The byte FFT is normalized decibels, not waveform amplitude. Ignore
    // the floor rather than exaggerating decoder noise into visible motion.
    const n=Math.max(0,bins[i]-24)/231
    sum+=n*n
  }
  return from<to?Math.sqrt(sum/(to-from)):0
}

export function radioSpectrum(){
  const bands=new Float32Array(spectrumBands)
  const frame={bands,bass:0,pulse:0,level:0,active:false}
  let source,context,analyser,bins,layout,last=-Infinity,next=-Infinity,previousBass=0,first=true
  let blockedSource,blockedContext
  function zero(){
    bands.fill(0)
    frame.bass=frame.pulse=frame.level=0
    frame.active=false
    previousBass=0
    last=next=-Infinity
    first=true
  }
  function contextState(){if(context?.state!=='running')detach()}
  function detach(){
    context?.removeEventListener?.('statechange',contextState)
    if(analyser){
      // Disconnect JUST our input edge, never the existing music output.
      // AnalyserNode's unconnected output cannot feed back into the speaker.
      try{source.disconnect(analyser)}catch{}
      try{analyser.disconnect()}catch{}
    }
    source=context=analyser=bins=layout=null
    zero()
  }
  function release(){
    detach()
    blockedSource=blockedContext=null
    return frame
  }
  function attach(nextSource,nextContext){
    if(source===nextSource&&context===nextContext&&analyser)return true
    if(source||analyser)detach()
    // A browser that rejects this optional tap must not retry connection on
    // every frame, or disturb playback. A new lifecycle/source can retry.
    if(blockedSource===nextSource&&blockedContext===nextContext)return false
    if(typeof nextContext?.createAnalyser!=='function'||typeof nextSource?.connect!=='function'){
      blockedSource=nextSource;blockedContext=nextContext
      return false
    }
    let node
    try{
      node=nextContext.createAnalyser()
      node.fftSize=fftSize
      node.minDecibels=-90
      node.maxDecibels=-18
      node.smoothingTimeConstant=.32
      const count=node.frequencyBinCount
      if(count!==fftSize/2||!Number.isFinite(nextContext.sampleRate)||nextContext.sampleRate<8000)throw Error('Unsupported radio analyser')
      const data=new Uint8Array(count),mapping=spectrumLayout(nextContext.sampleRate,count)
      nextSource.connect(node)
      source=nextSource;context=nextContext;analyser=node;bins=data;layout=mapping
      context.addEventListener?.('statechange',contextState)
      return true
    }catch{
      if(node){try{nextSource.disconnect(node)}catch{}try{node.disconnect()}catch{}}
      source=context=analyser=bins=layout=null
      blockedSource=nextSource;blockedContext=nextContext
      return false
    }
  }
  function sample(nextSource,nextContext,now){
    if(!nextSource||nextContext?.state!=='running')return release()
    if(!attach(nextSource,nextContext))return frame
    // The caller supplies its monotonic render clock, not the song/ride time.
    // Repeated RAFs between samples incur no decoder/FFT read or allocation.
    if(!Number.isFinite(now))return frame
    if(now>=last&&(now<next-.01||now-last<1000/30-.01))return frame
    const reset=first||now<last||now-last>200
    const elapsed=reset?spectrumInterval:Math.max(1000/30,Math.min(200,now-last))
    // Preserve the scheduled cadence rather than rounding up every sample
    // to the next RAF (which would turn 25Hz into 15Hz on 30fps phones).
    // No catch-up bursts after a long frame: 30Hz maximum instantaneous.
    next=reset||now>next+spectrumInterval?now+spectrumInterval:next+spectrumInterval
    last=now
    try{analyser.getByteFrequencyData(bins)}catch{
      const a=source,c=context
      detach()
      blockedSource=a;blockedContext=c
      return frame
    }
    // Time-constant smoothing keeps the same visual envelope at 30/60/120Hz
    // render rates and prevents a long background suspension inflating a beat.
    const attack=1-Math.exp(-elapsed/36),decay=1-Math.exp(-elapsed/125)
    const {bounds,bassLow,bassHigh}=layout
    let level=0
    for(let i=0;i<spectrumBands;i++){
      const n=energy(bins,bounds[2*i],bounds[2*i+1])
      const old=bands[i]
      bands[i]=old+(n-old)*(n>old?attack:decay)
      level+=bands[i]
    }
    const bass=energy(bins,bassLow,bassHigh)
    const rise=first?0:Math.max(0,bass-previousBass-.055)
    const former=frame.bass
    frame.bass=clamp(former+(bass-former)*(bass>former?attack:decay))
    // Positive spectral flux, not a synthetic oscillator or periodic beat.
    // A constant tone or stationary bass line ceases producing transients.
    frame.pulse=clamp(Math.max(rise*3.2,frame.pulse*Math.exp(-elapsed/105)))
    frame.level=clamp(level/spectrumBands)
    frame.active=frame.level>.012||frame.bass>.025||frame.pulse>.025
    if(!frame.active){frame.bass=frame.pulse=frame.level=0;bands.fill(0)}
    previousBass=bass
    first=false
    return frame
  }
  return {frame,sample,release}
}
