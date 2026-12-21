import {elevation} from './atlas.js'
import {southLoopSigns} from './south-loop-signs.js'

const corners=southLoopSigns.map(s=>Object.freeze(s.axis==='x'?[s.crossing,s.road]:[s.road,s.crossing]))
const [x0,z0]=corners[0],zStart=z0-102
export const southLoopStart=Object.freeze({x:x0,z:zStart,azimuth:Math.PI,altitude:elevation(x0,zStart)})
export const southLoopLength=corners.reduce((sum,[x,z],i)=>{
  const [nx,nz]=corners[(i+1)%corners.length]
  return sum+Math.hypot(nx-x,nz-z)
},0)
export const southLoopPath=Object.freeze([Object.freeze([x0,zStart]),...corners,corners[0]])
const legs=Object.freeze(corners.map(([x,z],i)=>{
  const s=southLoopSigns[i],next=corners[(i+1)%corners.length]
  const ix=s.axis==='x'?s.heading:0,iz=s.axis==='z'?s.heading:0
  const ox=Math.sign(next[0]-x),oz=Math.sign(next[1]-z)
  const place=s.title[0]+s.title.slice(1).toLowerCase()+' '+s.note[0]+s.note.slice(1).toLowerCase()
  return Object.freeze({x,z,ix,iz,ox,oz,message:`Turn ${s.turn<0?'left':'right'} · ${place}`})
}))
const finish=Object.freeze({x:x0,z:z0,ix:0,iz:-1,message:'Return to the first junction'})

export function canFollowSouthLoop(g){
  const p=g?.player,status=g?.daily?.status
  return !!(g?.city&&p&&!p.ridge&&!p.prototype&&!g.match&&!g.openLAN&&!g.localRiders?.length&&
    !g.arena?.active&&status!=='ready'&&status!=='running')
}

// A docked route guide only. It never writes a position, driving input,
// timer, record or discovery and never claims a turn from proximity alone.
export class SouthLoopGuide{
  index=0
  entered=false
  wrong=false
  constructor(g){this.warps=g.warps}
  get focus(){return legs[this.index]??finish}
  get message(){return this.wrong?'Return to the marked junction':this.focus.message}
  update(g){
    if(g.warps!==this.warps||!canFollowSouthLoop(g))return 'cancelled'
    const p=g.player
    if(p.airborne)return 'following'
    const {x,z,ix,iz,ox,oz}=this.focus
    const dx=p.x-x,dz=p.z-z,approach=dx*ix+dz*iz,lateral=Math.abs(dx*iz-dz*ix)
    if(approach>=-18&&approach<=1&&lateral<9&&(p.mx*ix+p.mz*iz)>0)this.entered=true
    if(this.index===legs.length){
      if(this.entered&&approach>=0&&approach<15&&lateral<9&&(p.mx*ix+p.mz*iz)>0)return 'done'
    }else if(this.entered){
      const outgoing=dx*ox+dz*oz,side=Math.abs(dx*oz-dz*ox)
      // Credit the outbound lane, not passing straight through the corner.
      if(outgoing>=5&&outgoing<25&&side<9&&(p.mx*ox+p.mz*oz)>0){
        this.index++
        this.entered=this.wrong=false
        return 'following'
      }
    }
    this.wrong=approach>10
    return 'following'
  }
}
