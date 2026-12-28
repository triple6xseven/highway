((state) => {
  // DEBUG disposable simulator only. Preserve the actual console call and
  // never store raw messages, URLs, stack text, arbitrary error names or user
  // properties. Fixed categories plus local bundled frame positions are
  // sufficient to diagnose a caught startup exception in the exact build.
  const evidence = state.startupEvidence = {consoleHookInstalled:false, consoleHookActiveAtStop:false, consoleErrors:0, recent:[], contextCreationErrors:0, contextLosses:0};
  const types = new Set(['Error','TypeError','RangeError','ReferenceError','SyntaxError','CompileError','LinkError','RuntimeError','AbortError','SecurityError','NetworkError','InvalidStateError','QuotaExceededError','NotSupportedError']);
  function safeError(value) {
    let name='other', message='', stack='';
    try {
      if (value && typeof value.name==='string' && types.has(value.name)) name=value.name;
      if (typeof value==='string') message=value.slice(0,512).toLowerCase();
      else if (value && typeof value.message==='string') message=value.message.slice(0,512).toLowerCase();
      if (value && typeof value.stack==='string') stack=value.stack.slice(0,4096);
    } catch { /* an exotic getter must never break the original console */ }
    let category='unknown';
    if (/out of memory|allocation failed|memory pressure|not enough memory/.test(message)) category='memory';
    else if (/context lost|context was lost|lost webgl/.test(message)) category='context-lost';
    else if (/webgl context|create(?:d|ing)? webgl|webgl2.*(?:support|available)|(?:webgl|gl).*context creation/.test(message)) category='context-creation';
    else if (/shader|framebuffer|render target|program link/.test(message)) category='graphics-setup';
    else if (/webassembly|\.wasm|wasm/.test(message)||['CompileError','LinkError','RuntimeError'].includes(name)) category='wasm';
    else if (/islands\.glb|gltf|vertex-colored mesh/.test(message)) category='model';
    else if (/asphalt relief|texture|image decode|image load/.test(message)) category='texture';
    else if (/load failed|failed to fetch|networkerror|network request|resource failed/.test(message)||name==='NetworkError') category='resource';
    else if (name==='AbortError'||/world owner closed|world startup aborted/.test(message)) category='owner-abort';
    else if (name==='TypeError'||name==='ReferenceError'||name==='RangeError'||name==='SyntaxError') category='javascript';
    else if (name==='SecurityError'||name==='NotSupportedError') category='platform';
    else if (value && typeof value==='object') {
      try { if (value.type==='error') category='resource-event'; } catch {}
    }
    const frames=[];
    const local=/(?:^|[@\s(])capacitor:\/\/localhost\/assets\/(index|graphics|three|view|bundler|rolldown-runtime|split-screen|mountain-contract)-[A-Za-z0-9_-]{1,64}\.js:(\d{1,7}):(\d{1,7})(?=$|[\s)])/gm;
    for (const match of stack.matchAll(local)) {
      if (frames.length===3) break;
      frames.push({module:match[1],line:Number(match[2]),column:Number(match[3])});
    }
    return {category,type:name,frames};
  }
  state.safeError=safeError;
  const errorOriginal=console.error;
  function wrapped(...args) {
    try {
      evidence.consoleErrors=Math.min(65535,evidence.consoleErrors+1);
      if(evidence.recent.length===8)evidence.recent.shift();
      // Actual game catch uses console.error(Error). Prefer that object; if
      // Three emits a single context error string, classify that safely too.
      const error=args.find(a=>a&&typeof a==='object')??args[0];
      evidence.recent.push(safeError(error));
    } catch { /* instrumentation must not change console or startup behavior */ }
    return Reflect.apply(errorOriginal,this,args);
  }
  try { console.error=wrapped; evidence.consoleHookInstalled=console.error===wrapped; } catch {}
  const creation=e=>{if(e.target?.id==='canvas')evidence.contextCreationErrors=Math.min(65535,evidence.contextCreationErrors+1);};
  const loss=e=>{if(e.target?.id==='canvas')evidence.contextLosses=Math.min(65535,evidence.contextLosses+1);};
  addEventListener('webglcontextcreationerror',creation,true);
  addEventListener('webglcontextlost',loss,true);
  state.finishStartupEvidence=()=>{
    try {
      evidence.consoleHookActiveAtStop=console.error===wrapped;
      if(evidence.consoleHookActiveAtStop)console.error=errorOriginal;
    } catch {}
    removeEventListener('webglcontextcreationerror',creation,true);
    removeEventListener('webglcontextlost',loss,true);
    state.finishStartupEvidence=null;
  };
})(state);
