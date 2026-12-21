import {Matrix4,Vector3} from 'three'
import {smooth} from './atlas.js'
import {marbleSupportIds} from './street-plan.js'
import {streetHitLifetime} from './street.js'
import {archBase,archEnd,marbleGateY,marbleGateZ,marbleMeet,marbleSupports} from './marble-gate.js'
import {packedWindowStride} from '../draw-window.js'

// Reserve the gate's swept volume only in index windows containing its
// vertices; the static tile remains immutable and can still be evicted.
export function prepareArch(geometry,window){
  const indices=geometry.index.array,tint=geometry.attributes.tint.array,a=window.bounds,box=geometry.boundingBox
  for(let i=0;i<window.count;){
    const end=Math.min(window.count,i+packedWindowStride),k=i/packedWindowStride*6
    let moving=false
    for(;i<end;i++){
      const tag=tint[4*indices[i]+3]
      if(tag>=archBase&&tag<archEnd)moving=true
    }
    if(!moving)continue
    for(const axis of [0,1,2]){
      a[k+axis]-=7;a[k+3+axis]+=7
      box.min.setComponent(axis,Math.min(box.min.getComponent(axis),a[k+axis]))
      box.max.setComponent(axis,Math.max(box.max.getComponent(axis),a[k+3+axis]))
    }
  }
  box.getBoundingSphere(geometry.boundingSphere)
  return {hit:null,t:0}
}

export const archMatrices=()=>Array.from({length:3},()=>new Matrix4())
const axis=new Vector3()
function pose(m,theta,x,y,z,dx,dy,dz){
  m.makeRotationAxis(axis,theta)
  const a=m.elements
  a[12]=x-a[0]*x-a[4]*y-a[8]*z+dx
  a[13]=y-a[1]*x-a[5]*y-a[9]*z+dy
  a[14]=z-a[2]*x-a[6]*y-a[10]*z+dz
}

// Rigid, bounded transforms, not free rigid bodies. The arriving car
// chooses the fall direction; replay rebuilds the same pose from time.
export function updateArch(state,active,time,reduced,matrices){
  // Old entries may remain for half a second before StreetState's sweep.
  // Never let an expired left-side hit mask a fresh right-side one.
  let hit=active?.get(marbleSupportIds[0])
  if(!hit||time<hit.at||time-hit.at>=streetHitLifetime)hit=active?.get(marbleSupportIds[1])
  if(!hit||time<hit.at||time-hit.at>=streetHitLifetime)hit=null
  const age=hit?time-hit.at:0
  const t=hit?(reduced?1:Math.min(1,age/1.35)):0
  if(state.hit===(hit??null)&&state.t===t)return
  state.hit=hit??null;state.t=t
  if(!t){for(const m of matrices)m.identity();return}
  const v=Math.hypot(hit.vx,hit.vz),nx=v?hit.vx/v:0,nz=v?hit.vz/v:1
  const sign=hit.id===marbleSupportIds[0]?-1:1
  const y=marbleGateY,z=marbleGateZ
  const early=smooth(0,.37,t),late=smooth(.19,1,t)
  // The lintel first pitches toward the broken foot, then settles with
  // its lowest hanging jewel just above the paving. Retain all seven gems.
  axis.set(0,0,sign)
  pose(matrices[0],-.15*early+.14*late,marbleMeet.x,y+4.3,z,
    nx*(.15*early+1.6*late),-1.59*early-1.42*late,nz*(.15*early+1.6*late))
  axis.set(nz,0,-nx)
  for(let i=0;i<2;i++){
    const post=marbleSupports[i],lead=sign===(i?1:-1)
    const s=smooth(lead?0:.18,lead?.88:1,t),theta=s*1.52
    // Bring the resting shaft clear of the planar Marble Arcade paving.
    // Includes its outboard capital (up to .83m from the centreline).
    pose(matrices[i+1],theta,post.x,y,z,nx*.42*s,.82*s,nz*.42*s)
  }
}
