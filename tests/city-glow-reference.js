import {wrap} from '../src/city/grid.js'

// The point shader discards a glow before project/size if its centre is
// beyond .64 * reach. X/Z bounds are conservative at any camera elevation.
export const glowReach=.64
const stride=48
export function prepareGlowWindow(geometry){
  const pos=geometry.attributes.position.array
  const total=pos.length/3,groups=Math.ceil(total/stride)
  const bounds=new Float32Array(groups*4)
  for(let i=0,k=0;i<total;i+=stride,k+=4){
    let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity
    for(let n=i*3,end=Math.min(i+stride,total)*3;n<end;n+=3){
      x=Math.min(x,pos[n]);z=Math.min(z,pos[n+2])
      X=Math.max(X,pos[n]);Z=Math.max(Z,pos[n+2])
    }
    bounds[k]=(X+x)*.5
    bounds[k+1]=(Z+z)*.5
    bounds[k+2]=(X-x)*.5
    bounds[k+3]=(Z-z)*.5
  }
  function canGlow(i,eye,limit){
    const j=i*4
    const x=Math.max(0,Math.abs(wrap(eye.x-bounds[j]))-bounds[j+2])
    const z=Math.max(0,Math.abs(wrap(eye.z-bounds[j+1]))-bounds[j+3])
    return x*x+z*z<=limit
  }
  return (eye,reach)=>{
    // Allow precision slack between CPU positions and WebGL's wrapped
    // transform. Leave additive order and the single original draw intact.
    const limit=(glowReach*reach+.25)**2
    let first=0,last=groups-1
    while(first<=last&&!canGlow(first,eye,limit))first++
    while(first<last&&!canGlow(last,eye,limit))last--
    const start=Math.min(first*stride,total)
    const count=Math.max(0,Math.min((last+1)*stride,total)-start)
    if(geometry.drawRange.start!==start||geometry.drawRange.count!==count)geometry.setDrawRange(start,count)
  }
}
