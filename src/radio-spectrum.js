// A passive, route-scoped tap of an already authorized audio graph.
// Never opens a decoder, creates an oscillator or resumes an AudioContext.
// Only compact, ephemeral display metrics leave this module.
export const spectrumBands=16
// A 30 Hz read remains bounded even at unlimited rendering. At 30 fps,
// 25 Hz sampling previously alternated between 33 and 67 ms, enough to
// miss short transients. The visual envelope has its own time constants.
export const spectrumInterval=1000/30
const fftSize=2048
const clamp=n=>Math.min(1,Math.max(0,n))
const minDb=-96,maxDb=-6,displayFloor=-82,lowestDb=-120,highestDb=12
const byteScale=(maxDb-minDb)/255

// Each non-DC bin belongs to exactly one display band from the first
// representable frequency to Nyquist. At phone/desktop rates we keep all
// 16 bands nonempty; the final band no longer stops at 12 kHz.
export function spectrumLayout(rate,count){
  const hz=rate/(count*2),bounds=new Uint16Array(spectrumBands*2)
  let from=1
  for(let i=0;i<spectrumBands;i++){
    const remaining=spectrumBands-i-1
    const to=i===spectrumBands-1?count:Math.min(count-remaining,Math.max(from+1,Math.round(count**((i+1)/spectrumBands))))
    bounds[2*i]=from
    bounds[2*i+1]=to
    from=to
  }
  return {bounds,bassLow:Math.min(count-1,Math.max(1,Math.ceil(35/hz))),
    bassHigh:Math.min(count,Math.max(2,Math.ceil(220/hz)))}
}

// Half-decibel power lookup. Summing actual energies is more meaningful
// than treating normalized dB bytes as amplitudes. Keep the table shared
// and immutable inside the module; no per-read exponentiation/allocation.
const powers=Float64Array.from({length:2*(highestDb-lowestDb)+1},(_,i)=>10**((lowestDb+i*.5)/10))
function levelDb(value,bytes){
  const db=bytes?minDb+value*byteScale:value
  return Number.isFinite(db)?Math.max(lowestDb,Math.min(highestDb,db)):lowestDb
}
function power(db){return powers[Math.round((db-lowestDb)*2)]}
function bandDb(bins,from,to,bytes){
  let sum=0,peak=lowestDb
  for(let i=from;i<to;i++){
    const db=levelDb(bins[i],bytes)
    peak=Math.max(peak,db)
    sum+=power(db)
  }
  // An isolated 19 kHz tone should still be seen in a wider high band.
  // Blend its peak with its RMS instead of diluting it by hundreds of bins.
  const rms=10*Math.log10(sum/(to-from))
  return peak+.35*(rms-peak)
}
function display(db,reference){
  const top=Math.max(-60,Math.min(-8,reference+4))
  return clamp((db-displayFloor)/(top-displayFloor))
}

export function radioSpectrum(){
  const bands=new Float32Array(spectrumBands)
  // Absolute energy answers "what is currently sounding?". A second, causal
  // envelope answers "which parts of that sound just changed?". Keeping
  // them separate lets a loud, highly compressed passage still articulate
  // shapes without pretending a sustained note is a string of new beats.
  const accents=new Float32Array(spectrumBands),bed=new Float32Array(spectrumBands)
  const frame={bands,accents,bass:0,pulse:0,level:0,active:false}
  const raw=new Float32Array(spectrumBands)
  let source,context,analyser,bins,layout,bassBins,byteData=true,last=-Infinity,next=-Infinity,first=true
  let previousBass=lowestDb,reference=lowestDb,fluxMean=0,fluxDev=0,lastOnset=-Infinity,warmUntil=-Infinity
  let blockedSource,blockedContext
  function zero(){
    bands.fill(0);accents.fill(0);bed.fill(lowestDb)
    frame.bass=frame.pulse=frame.level=0
    frame.active=false
    raw.fill(lowestDb)
    previousBass=reference=lowestDb
    fluxMean=fluxDev=0
    warmUntil=lastOnset=last=next=-Infinity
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
    source=context=analyser=bins=layout=bassBins=null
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
      node.minDecibels=minDb
      node.maxDecibels=maxDb
      // Visual smoothing below is time-based; FFT smoothing would smear
      // the very transient we need. Float readings avoid a saturated -18 dB
      // ceiling on compressed, loud music. Retain the byte-only fallback.
      node.smoothingTimeConstant=0
      const count=node.frequencyBinCount
      if(count!==fftSize/2||!Number.isFinite(nextContext.sampleRate)||nextContext.sampleRate<8000)throw Error('Unsupported radio analyser')
      const bytes=typeof node.getFloatFrequencyData!=='function'
      const data=bytes?new Uint8Array(count):new Float32Array(count),mapping=spectrumLayout(nextContext.sampleRate,count)
      const history=new Float32Array(mapping.bassHigh-mapping.bassLow)
      nextSource.connect(node)
      source=nextSource;context=nextContext;analyser=node;bins=data;layout=mapping;bassBins=history;byteData=bytes
      context.addEventListener?.('statechange',contextState)
      return true
    }catch{
      if(node){try{nextSource.disconnect(node)}catch{}try{node.disconnect()}catch{}}
      source=context=analyser=bins=layout=bassBins=null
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
    if(now>=last&&(now<next-.01||now-last<spectrumInterval-.01))return frame
    const reset=first||now<last||now-last>200
    // A freshly connected analyser starts with a partially filled FFT
    // window. Its apparent initial ramp is not a new bass hit.
    if(first||now<last)warmUntil=now+1000*fftSize/context.sampleRate
    const primed=now>=warmUntil&&last>=warmUntil
    const elapsed=reset?spectrumInterval:Math.max(spectrumInterval,Math.min(200,now-last))
    // Never catch up with multiple FFT reads after a renderer stall.
    // Preserve the phase while bounding every pair of reads to 30 Hz.
    next=reset||now>next+spectrumInterval?now+spectrumInterval:next+spectrumInterval
    last=now
    try{if(byteData)analyser.getByteFrequencyData(bins);else analyser.getFloatFrequencyData(bins)}catch{
      const a=source,c=context
      detach()
      blockedSource=a;blockedContext=c
      return frame
    }
    // One FFT read, one complete band pass, one tiny independent bass
    // span. No hidden beat clock, BPM extrapolation or future samples.
    const {bounds,bassLow,bassHigh}=layout
    // A band only attacks after positive spectral movement relative to both
    // its last observation and its own short-term bed. Then it rings down
    // between real measurements; no global tempo or playback clock is used.
    const follow=1-Math.exp(-elapsed/175),fall=Math.exp(-elapsed/96)
    let peak=lowestDb
    for(let i=0;i<spectrumBands;i++){
      const n=bandDb(bins,bounds[2*i],bounds[2*i+1],byteData)
      const previous=raw[i]
      if(reset||!primed){bed[i]=n;accents[i]=0}
      else{
        const excursion=n-bed[i]-.7
        // Gate absolute noise and inaudible leakage below a much louder
        // carrier. Narrow jitter close to a flat bed is not articulation.
        const audible=clamp((n-Math.max(-78,reference-42))/10)
        const attack=n-previous>.22&&excursion>0?audible*excursion/(excursion+1.6):0
        accents[i]=Math.max(attack,accents[i]*fall)
        bed[i]+=(n-bed[i])*follow
      }
      raw[i]=n
      peak=Math.max(peak,n)
    }
    let sum=0,positive=0
    for(let i=bassLow,j=0;i<bassHigh;i++,j++){
      const db=levelDb(bins[i],byteData),p=power(db)
      sum+=p
      if(!reset)positive+=p*Math.max(0,db-bassBins[j])
      bassBins[j]=db
    }
    const bass=10*Math.log10(sum/(bassHigh-bassLow))
    if(reset){
      reference=peak;fluxMean=fluxDev=0;lastOnset=-Infinity
      frame.pulse=0
    }else{
      // Quiet passages get a useful range without raising the absolute
      // noise floor. Slowly follow sustained loudness, not every kick.
      reference+=(peak-reference)*(1-Math.exp(-elapsed/(peak>reference?260:1800)))
      const delta=bass-previousBass
      const rise=Math.max(0,delta,positive/sum)
      const threshold=Math.max(1.15,fluxMean+2.7*fluxDev+.35)
      frame.pulse*=Math.exp(-elapsed/85)
      // A pulse is emitted only on a measured, audible positive bass
      // transition. The total bass energy must rise as well as local
      // bins: constant-energy pitch changes and treble alone are not kicks.
      const onset=primed&&bass>-76&&delta>.55&&rise>threshold&&now-lastOnset>=75
      if(onset){
        frame.pulse=Math.max(frame.pulse,clamp(.32+.26*(rise-threshold)))
        lastOnset=now
      }else if(primed&&now-lastOnset>=75){
        const noise=1-Math.exp(-elapsed/600)
        const candidate=Math.min(threshold,rise)
        fluxDev+=(Math.abs(candidate-fluxMean)-fluxDev)*noise
        fluxMean+=(candidate-fluxMean)*noise
      }
    }
    previousBass=bass
    const attack=1-Math.exp(-elapsed/24),decay=1-Math.exp(-elapsed/110)
    let level=0,highest=0
    for(let i=0;i<spectrumBands;i++){
      const n=display(raw[i],reference),old=bands[i]
      bands[i]=old+(n-old)*(n>old?attack:decay)
      level+=bands[i];highest=Math.max(highest,bands[i])
    }
    const n=display(bass,reference),former=frame.bass
    frame.bass=clamp(former+(n-former)*(n>former?attack:decay))
    frame.level=clamp(level/spectrumBands)
    frame.active=highest>.035||frame.bass>.025||frame.pulse>.025
    if(!frame.active){frame.bass=frame.pulse=frame.level=0;bands.fill(0);accents.fill(0)}
    first=false
    return frame
  }
  return {frame,sample,release}
}
