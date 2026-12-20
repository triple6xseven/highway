import {BufferAttribute,DynamicDrawUsage} from 'three'
import {half,wrap} from './grid.js'
import {glowReach} from './glow-window.js'
import {ChangedRows} from './instance-rows.js'

// Lamps and kiosks share one unsorted point stream. A prefix/suffix window
// cannot skip the dead rows between its geographically distant end sites.
// Keep the original primitive order in one small, reusable index instead.
const cell=60,side=cell*.5,reachStep=24
const eyeCell=n=>cell*Math.floor((wrap(n)+half)/cell)-half+side

export function prepareStreetGlowWindow(geometry){
  const {array:position,count}=geometry.getAttribute('position')
  const rows=count<65536?new Uint16Array(count):new Uint32Array(count)
  for(let i=0;i<count;i++)rows[i]=i
  const index=new BufferAttribute(rows,1).setUsage(DynamicDrawUsage)
  const changes=new ChangedRows(index)
  geometry.setIndex(index)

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
    for(let i=0,j=0;i<count;i++,j+=3){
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
    changes.flush()
    if(geometry.drawRange.count!==visible)geometry.setDrawRange(0,visible)
  }
}
