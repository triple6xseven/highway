(() => {
  // Called at low frequency by the installed wrapper, never by Pages.
  // No DOM geometry, GL probes, saves, input, radio/network payloads or
  // device identifiers are serialized. Do not retain the full report.
  if (location.protocol !== 'capacitor:' || location.host !== 'localhost' || location.port || location.username || location.password) return {status:'wrongOrigin'};
  if (document.hidden) return {status:'hidden'};
  if (typeof window.highwayReport !== 'function') return {status:'starting'};
  const start = performance.now();
  try {
    const r = window.highwayReport();
    const phase = ['menu','drive','split','garage','pause','settings','events','room','academy','touge','results','passResult','lessonResult'].includes(r.phase) ? r.phase : 'other';
    const n = (value, limit, factor=1) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= limit ? Math.round(value*factor) : null;
    const ms = value => n(value,60_000,100);
    // The rolling game distribution retains old drive data in a parked view.
    const active = (phase === 'drive' || phase === 'split') && Number.isInteger(r.timingSamples) && r.timingSamples > 0 && r.timingSamples <= 180;
    return {status:'ready', phase, lost:typeof r.lost==='boolean'?r.lost:null,
      timings:active?r.timingSamples:null,
      fps100:active?n(r.fps,1000,100):null, callbacks100:active?n(r.callbackFps,1000,100):null,
      frameP50:active?ms(r.frameMs?.p50):null, frameP95:active?ms(r.frameMs?.p95):null,
      frameP99:active?ms(r.frameMs?.p99):null, frameMax:active?ms(r.frameMs?.max):null,
      simP95:active?ms(r.simulationAndGameMs?.p95):null, submitP95:active?ms(r.renderSubmissionMs?.p95):null,
      gpuP95:active?ms(r.gpuMs?.p95):null,
      draws:n(r.draws,1_000_000),triangles:n(r.triangles,100_000_000),
      width:n(r.resolution?.[0],16384),height:n(r.resolution?.[1],16384),loadLevel:n(r.loadLevel,100),
      targetFPS:n(r.targetFps,1000),reportCost:ms(performance.now()-start)};
  } catch { return {status:'reportError'}; }
})()
