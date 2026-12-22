import {BufferAttribute,DynamicDrawUsage} from 'three'
import {half,wrap} from './grid.js'
import {ChangedRows} from './instance-rows.js'

// A prefix/suffix window cannot skip dark lights between distant active rows.
// Keep the original primitive order in one small, reusable index instead.
// The point shader discards a glow beyond .64 * reach.
export const glowReach=.64
const cell=60,side=cell*.5,reachStep=24,packet=32
const eyeCell=n=>cell*Math.floor((wrap(n)+half)/cell)-half+side

export function prepareGlowWindow(geometry){
  const {array:position,count}=geometry.getAttribute('position')
  const rows=count<65536?new Uint16Array(count):new Uint32Array(count)
  for(let i=0;i<count;i++)rows[i]=i
  const index=new BufferAttribute(rows,1).setUsage(DynamicDrawUsage)
  const changes=new ChangedRows(index)
  geometry.setIndex(index)

  // Both batches emit lights in district order. A whole packet often lies
  // outside the cell. Keep immutable X/Z bounds; street impacts only move Y.
  // A packet straddling a seam can be too wide to reject, never too narrow.
  const bounds=new Float64Array(4*Math.ceil(count/packet))
  for(let i=0,b=0;i<count;i+=packet,b+=4){
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    for(let j=i*3,end=Math.min(i+packet,count)*3;j<end;j+=3){
      x0=Math.min(x0,position[j]);x1=Math.max(x1,position[j])
      z0=Math.min(z0,position[j+2]);z1=Math.max(z1,position[j+2])
    }
    bounds[b]=(x1+x0)*.5;bounds[b+1]=(x1-x0)*.5
    bounds[b+2]=(z1+z0)*.5;bounds[b+3]=(z1-z0)*.5
  }

  let cellX=Infinity,cellZ=Infinity,upper=-Infinity
  return (eye,reach)=>{
    const x=eyeCell(eye.x),z=eyeCell(eye.z)
    // Keep a full step of hysteresis when reach settles on a boundary;
    // always expand before any point could acquire nonzero alpha.
    const reband=reach>upper||reach<=upper-2*reachStep
    if(!reband&&x===cellX&&z===cellZ)return
    if(reband)upper=reachStep*Math.ceil(reach/reachStep)
    cellX=x
    cellZ=z
    const radius=glowReach*upper+.25,limit=radius*radius
    let visible=0
    const margin=radius+side
    for(let start=0,b=0;start<count;start+=packet,b+=4){
      if(Math.abs(wrap(bounds[b]-x))>margin+bounds[b+1]||
        Math.abs(wrap(bounds[b+2]-z))>margin+bounds[b+3])continue
      for(let i=start,j=i*3,end=Math.min(i+packet,count);i<end;i++,j+=3){
        // These distances are lower bounds for every possible eye in the
        // cell and every altitude (including a temporarily removed lamp).
        const dx=Math.max(0,Math.abs(wrap(position[j]-x))-side)
        if(dx>radius)continue
        const dz=Math.max(0,Math.abs(wrap(position[j+2]-z))-side)
        if(dx*dx+dz*dz>limit)continue
        if(rows[visible]!==i){
          rows[visible]=i
          changes.mark(visible)
        }
        visible++
      }
    }
    changes.flush()
    if(geometry.drawRange.count!==visible)geometry.setDrawRange(0,visible)
  }
}
