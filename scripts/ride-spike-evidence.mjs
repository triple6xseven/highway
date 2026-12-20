// The recorder keeps at most one peak per sample window, capped across the ride.
// These are paired durations for that retained peak, not window-wide maxima.
const unsigned=n=>Number.isSafeInteger(n)&&n>=0
const comparisons=['longerPreviousWork','longerOutsideWait','nearEqual',
  'includesSkippedCallbacks','skipCountUnknown','timingUnknown']
const spans=['withinWindow','startsBeforeWindow','nearWindowStart','unknown']
const counts=names=>Object.fromEntries(names.map(name=>[name,0]))
export const newSpikeEvidence=()=>({
  retained:0,previousWorkVsOutside:counts(comparisons),sampleSpan:counts(spans)
})

function compare(p,qualified){
  if(!unsigned(p('gap10'))||p('gap10')===0)return 'timingUnknown'
  const skips=p('skips')
  if(!unsigned(skips))return 'skipCountUnknown'
  // v8 does not carry the sum of skipped work or waits. Comparing the
  // previous draw's work to a single maximum would omit those callbacks.
  if(skips>0)return 'includesSkippedCallbacks'
  const prev=p('prevWork10'),wait=p('outsideFrame10')
  if(!qualified||!unsigned(prev)||!unsigned(wait))return 'timingUnknown'
  // Each duration was rounded separately to 0.1 ms.
  if(Math.abs(prev-wait)<=1)return 'nearEqual'
  return prev>wait?'longerPreviousWork':'longerOutsideWait'
}

function span(p,w){
  if(!w)return 'unknown'
  const end=p('ms'),gap=p('gap10'),wend=w('ms'),width=w('windowMs')
  if(![end,gap,wend,width].every(unsigned)||!gap||!width||width>wend)return 'unknown'
  // Window end, width and spike endpoint were rounded to ms, gap to tenths.
  // Allow 2 ms rather than treating rounding at the boundary as a crossing.
  const start=wend-width,previous=end-gap/10
  if(end<start-2||end>wend+1||previous < -1)return 'unknown'
  return previous<start-2?'startsBeforeWindow':previous>start+2?'withinWindow':'nearWindowStart'
}

export function recordSpikeEvidence(summary,p,w,qualified){
  const previousWorkVsOutside=compare(p,qualified),sampleSpan=span(p,w)
  summary.retained++
  summary.previousWorkVsOutside[previousWorkVsOutside]++
  summary.sampleSpan[sampleSpan]++
  return {previousWorkVsOutside,sampleSpan}
}
