// A controller-side two-mode comparison. It uses existing single commands,
// never extends the consent lease and never restarts after an interruption.
export function labComparison(send,done){
  let pending=null
  function finish(reason){const value=pending;pending=null;if(value)done({reason,results:value.results});return !!value}
  function next(){
    const cfg=pending?.queue.shift()
    if(!cfg){finish('complete');return false}
    pending.expected=cfg
    if(!send('run',cfg)){finish('unable to send');return false}
    return true
  }
  return {
    start(cfg){if(pending)return false;pending={queue:['city','standalone'].map(mode=>({...cfg,mode})),results:[],expected:null};return next()},
    receive(msg){
      if(!pending)return false
      if(msg.status!=='complete'){finish(msg.status);return true}
      const d=msg.data,s=d?.scenario,e=pending.expected
      if(!s||s.route!==e.route||s.mode!==e.mode||s.station!==e.station||d.isolated!==true||d.warmup!==true||!(d.meters>=220)||d.hits!==0){finish('invalid receipt');return true}
      pending.results.push(d);next();return true
    },
    cancel(reason='disconnected'){finish(reason)},
    get active(){return !!pending},get index(){return pending?pending.results.length+1:0}
  }
}
const profile=r=>{const s=r?.start??{};return JSON.stringify([r?.build,s.viewport,s.resolution,s.quality,s.graphicsPreset,s.effectiveAA,s.samples,s.adaptiveQuality,s.loadLevel,s.targetFps,s.pcTier,s.pcEffects,s.pcExperimental,s.orientation,s.devicePixelRatio,s.renderScale])}
export function comparisonSummary(result){
  const rows=result.results.map(r=>({mode:r.scenario.mode,fps:r.fps,p95Ms:r.p95Ms,p99Ms:r.p99Ms,long50:r.long50,
    simMs:r.p95SimMs,submitMs:r.p95SubmitMs,drawIntervals:r.drawIntervals,callbackRate:r.callbackRate,callbackP95Ms:r.callbackP95Ms,pacerSkips:r.pacerSkips,p95AdaptMs:r.p95AdaptMs,adaptationChanged:r.adaptationChanged,interruptions:r.interruptions,ticks:r.ticks,meters:r.meters,hits:r.hits,warmup:r.warmup,isolated:r.isolated}))
  const matched=result.reason==='complete'&&rows.length===2&&result.results.every(r=>!r.adaptationChanged&&!r.interruptions)&&profile(result.results[0])===profile(result.results[1])
  return {kind:'two-mode-comparison',reason:result.reason,matched,rows}
}
