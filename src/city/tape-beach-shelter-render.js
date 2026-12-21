import {Matrix4,Vector3} from 'three'
import {elevation,smooth,wrap} from './atlas.js'
import {shelterFallSeconds,cityShelters,tapeShelterRear} from './tape-beach-shelter-plan.js'
import {packedWindowStride} from '../draw-window.js'

// Reserve a few spare values in the existing tint byte. The facade shader
// shades all of them as ordinary matte stone after applying the transform.
export const shelterRenderBase=200
export const shelterPartCount=4
export const shelterRenderEnd=shelterRenderBase+cityShelters.length*shelterPartCount
export const isShelterKind=kind=>kind>=shelterRenderBase&&kind<shelterRenderEnd
export const shelterKind=(id,part)=>shelterRenderBase+id*shelterPartCount+part

export function shelterMatrices(){
  return Array.from({length:shelterRenderEnd-shelterRenderBase},()=>new Matrix4())
}
const tilesByX=new Map()
for(const shade of cityShelters){
  let row=tilesByX.get(shade.tileX)
  if(!row)tilesByX.set(shade.tileX,row=new Map())
  row.set(shade.tileZ,shade)
}
export const shelterTile=tile=>tilesByX.get(tile.x)?.get(tile.z)

const padX=12,padY=9
export function prepareShelterTile(shade,geometry,window){
  const vertices=Array.from({length:shelterPartCount},()=>new Set())
  const {array:positions}=geometry.attributes.position,{array:tint}=geometry.attributes.tint
  const indices=geometry.index.array,from=shelterKind(shade.id,0)
  const affected=new Set()
  for(let i=0;i<window.count;i++){
    const vertex=indices[i],part=tint[vertex*4+3]-from
    if(part>=0&&part<shelterPartCount){
      vertices[part].add(vertex)
      affected.add(Math.floor(i/packedWindowStride)*6)
    }
  }
  // The cut between invisible and visible indices must still contain the
  // moved roof on a close side view. Pad only windows containing a part.
  const a=window.bounds,box=geometry.boundingBox
  for(const k of affected){
    a[k]-=padX;a[k+1]-=padY;a[k+2]-=padX
    a[k+3]+=padX;a[k+4]+=padY;a[k+5]+=padX
    box.min.x=Math.min(box.min.x,a[k])
    box.min.y=Math.min(box.min.y,a[k+1])
    box.min.z=Math.min(box.min.z,a[k+2])
    box.max.x=Math.max(box.max.x,a[k+3])
    box.max.y=Math.max(box.max.y,a[k+4])
    box.max.z=Math.max(box.max.z,a[k+5])
  }
  box.getBoundingSphere(geometry.boundingSphere)
  const pieces=vertices.map(ids=>{
    const points=new Float32Array(ids.size*3)
    let n=0
    for(const id of ids){
      const o=id*3
      points[n++]=positions[o];points[n++]=positions[o+1];points[n++]=positions[o+2]
    }
    return points
  })
  return {shade,pieces,event:null,progress:0}
}

const axis=new Vector3()
function pose(out,theta,px,py,pz,dx,dy,dz){
  out.makeRotationAxis(axis,theta)
  const m=out.elements
  m[12]=px-(m[0]*px+m[4]*py+m[8]*pz)+dx
  m[13]=py-(m[1]*px+m[5]*py+m[9]*pz)+dy
  m[14]=pz-(m[2]*px+m[6]*py+m[10]*pz)+dz
}
function settle(matrix,vertices){
  const m=matrix.elements
  let rise=0
  for(let i=0;i<vertices.length;i+=3){
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
    const tx=m[0]*x+m[4]*y+m[8]*z+m[12]
    const ty=m[1]*x+m[5]*y+m[9]*z+m[13]
    const tz=m[2]*x+m[6]*y+m[10]*z+m[14]
    // A footing can remain a few centimetres embedded in the earth.
    rise=Math.max(rise,elevation(tx,tz)-.055-ty)
  }
  m[13]+=rise
}

// Recompute from the authoritative simulation event, never an accumulated
// display timer. Cached/hidden routes and returning views settle identically.
export function updateShelterTile(state,event,time,reduced,matrices){
  if(!event||!Number.isFinite(event.at)||event.at>time)event=null
  const age=event?time-event.at:0
  const t=event?(reduced||age+1e-8>=shelterFallSeconds?1:age/shelterFallSeconds):0
  if(state.event===event&&state.progress===t)return
  state.event=event
  state.progress=t
  const s=state.shade,start=s.id*shelterPartCount
  if(!t){
    for(let i=0;i<shelterPartCount;i++)matrices[start+i].identity()
    return
  }
  const speed=Math.hypot(event.vx,event.vz)||0
  const dx=speed?event.vx/speed:s.side,dz=speed?event.vz/speed:0
  axis.set(dz,0,-dx)
  const strength=Math.min(1,speed/44)
  const early=smooth(0,.35,t),late=smooth(.35,1,t)
  const px=s.x+s.side*tapeShelterRear
  const hitZ=Number.isFinite(event.z)?wrap(event.z-s.z):0
  const pz=s.z+Math.max(-3.025,Math.min(3.025,hitZ))
  const py=elevation(px,pz)+.12
  const sharedTilt=.34*early
  for(let i=0;i<shelterPartCount;i++){
    const m=matrices[start+i]
    if(i===0){
      // Fascia, beams and soffit stay together as a falling slab.
      const slide=late*(1.15+1.6*strength)
      pose(m,sharedTilt-late*.31,px,py,pz,dx*slide,-late*4.85,dz*slide)
    }else if(i<=2){
      // The posts start under the same roof, then tip onto their own feet.
      const foot=s.posts[i-1].foundation,slide=late*(.24+.32*strength)*(i===1?1:.7)
      pose(m,sharedTilt+late*(1.14+i*.031),px+(foot.x-px)*late,py+(foot.y-py)*late,
        pz+(foot.z-pz)*late,dx*slide,0,dz*slide)
    }else{
      const bench=s.legs[0],roll=smooth(.14,.95,t),slide=roll*(.72+1.12*strength)
      pose(m,roll*(Math.PI-.14),bench.x,bench.y,s.z,dx*slide,0,dz*slide)
    }
    settle(m,state.pieces[i])
  }
}
