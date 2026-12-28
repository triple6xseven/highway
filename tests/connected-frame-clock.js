// Test-only clock for finite, authored physics programs in the connected
// lab. Keep the actual browser animation callbacks and WebGL submissions;
// make their delivered timestamps deterministic only while explicitly
// testing fixed-tick maneuvers. Never install this in the shipped game.
export function installConnectedFrameClock(host=window){
  const raf=host.requestAnimationFrame.bind(host)
  let fixed=false,previous,logical=0,extra=0
  host.requestAnimationFrame=callback=>raf(now=>{
    if(now!==previous){
      logical=previous===undefined?now:logical+(fixed?1000/60:now-previous)
      logical+=extra
      extra=0
      previous=now
    }
    callback(logical)
  })
  host.connectedFrameClock={
    fixed(on){fixed=on;if(!fixed)extra=0},
    // Explicit interruption witness. A synthetic gap exercises the real
    // application's guard; there is no recovery, retry or clock debt bypass.
    interrupt(){if(!fixed)throw Error('Use fixed maneuver mode first');extra=600}
  }
}
