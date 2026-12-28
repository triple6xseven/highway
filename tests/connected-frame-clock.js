// Test-only clock for finite, authored physics programs and bounded
// local fixture drives. Keep the actual browser animation callbacks and WebGL submissions;
// make their delivered timestamps deterministic only while explicitly
// testing fixed-tick maneuvers. Never install this in the shipped game.
export function installConnectedFrameClock(host=window){
  const raf=host.requestAnimationFrame.bind(host)
  let fixed=false,step=1000/60,previous,logical=0,extra=0
  host.requestAnimationFrame=callback=>raf(now=>{
    if(now!==previous){
      logical=previous===undefined?now:logical+(fixed?step:now-previous)
      logical+=extra
      extra=0
      previous=now
    }
    callback(logical)
  })
  host.connectedFrameClock={
    fixed(on,ms=1000/60){
      if(on&&(!Number.isFinite(ms)||ms<=0||ms>100))throw Error('Use a bounded fixture step of at most 100ms')
      step=ms;fixed=on
      if(!fixed)extra=0
    },
    // Explicit interruption witness. A synthetic gap exercises the real
    // application's guard; there is no recovery, retry or clock debt bypass.
    interrupt(){if(!fixed)throw Error('Use fixed maneuver mode first');extra=600}
  }
}
