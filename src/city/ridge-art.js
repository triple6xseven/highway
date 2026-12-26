import {eclipseForkWarning} from '../course-design/eclipse-cathedral-contract.js'
import * as T from 'three'
import {climbs,approach,crest,end,sideAt,returnGate,mouthGuardWidth,mouthGuardHeight} from './climbs.js'
import {mouthHeight,ridgeSurface} from './ridge-road.js'

// A separate material range keeps route 09 distinct from the glowing
// tunnel cap (32) and the Asterion facade (33).
// Sign IDs use the standalone route index even when native routes are sparse.
export const passSignKind=40, passSignRows=Math.max(...climbs.map(g=>g.index))+1
// All entrance plates share a small atlas. A number, silhouette and
// accent colour identify the pass from either an avenue or the route sheet.
export function passSigns(){
  const c=document.createElement('canvas'),p=c.getContext('2d')
  c.width=384;c.height=passSignRows*64
  for(const g of climbs){
    const color='#'+g.ink.toString(16).padStart(6,'0')
    p.save()
    p.translate(0,g.index*64)
    const dusk=p.createLinearGradient(0,0,384,0)
    dusk.addColorStop(0,'#2d173c')
    dusk.addColorStop(.7,'#0b102b')
    dusk.addColorStop(1,color)
    p.fillStyle=dusk;p.fillRect(0,0,384,64)
    p.fillStyle=color;p.fillRect(6,5,50,54)
    p.font='900 30px Arial';p.textAlign='center'
    p.fillStyle='#11112d';p.fillText(g.number,31,42)
    p.textAlign='left'
    p.font='bold 14px Arial'
    p.fillStyle=color;p.fillText('◉  DOWNHILL    /    ↑  CLIMB',69,20)
    p.font='italic 900 29px Arial';p.fillStyle='#fff'
    p.fillText(g.name.toUpperCase(),67,50,231)
    p.fillStyle='#130d2f';p.beginPath();p.moveTo(300,59)
    for(const [x,y] of [[325,19],[338,32],[353,7],[383,59]])p.lineTo(x,y)
    p.fill()
    p.restore()
  }
  return new T.CanvasTexture(c)
}

const steel=0x332a4b,rose=0xff579a,cyan=0x56e9ff
function point(g,d,out={}){
  out.d=d
  if(d>=approach)return ridgeSurface(g,d,0,out)
  out.banked=false
  out.x=g.x
  out.z=g.z+g.dir*d
  out.y=mouthHeight(g,d)
  out.fx=0
  out.fz=g.dir
  out.width=sideAt(d,g)
  return out
}
function at(g,q,w,h,out=[0,0,0]){
  const x=q.x-w*q.fz,z=q.z+w*q.fx
  const y=q.d<24?mouthHeight(g,q.d,x):q.banked?q.y+w*q.crossSlope:q.y
  out[0]=x;out[1]=y+h;out[2]=z
  return out
}

// One strip per two metres, laid on the exact centreline used by the tyres.
// The tunnel is shared by the exterior tile and the pass scene.
export function deck(m,g,from,to){
  deckSteps(m,g,from,to,false).next()
}
export function* deckSteps(m,g,from,to,sliced=true){
  // The packed writer consumes vertices synchronously. Retain four corners
  // and two rows per deck generator rather than per strip. A second viewport
  // or interrupted Summit warmup has its own scratch.
  let a=point(g,from),b={}
  const A=[0,0,0],B=[0,0,0],C=[0,0,0],D=[0,0,0]
  const band=(l,h,r,k,col,mode=0,n=l,t=r)=>{
    m.quad(at(g,a,l,h,A),at(g,b,n,h,B),at(g,b,t,k,C),at(g,a,r,k,D),col,mode)
  }
  // The asphalt and six rail faces run without gaps and meet at the
  // same row, finish and transverse UV. A packed deck can carry their
  // two far vertex IDs into the next strip instead of hashing them again.
  // Never reuse a row between generators or for broken lines and caps.
  const ends=m.vertex?new Int32Array(14).fill(-1):null
  const branchEnds=g.branch&&m.vertex?new Int32Array(42).fill(-1):null
  const stripA={},stripB={}
  // Dedicated near/far heights for the shared-plaza internal rails,
  // which open into three physical bridges instead of one broad ribbon.
  const height=(h,scale)=>.033+(h-.033)*scale
  function id(q,w,y,col,mode,corner){
    const p=at(g,q,w,y,A)
    return m.vertex(p[0],p[1],p[2],col,mode,mode===11?corner:-1)
  }
  function joined(slot,l,h,r,k,col,mode,n,t){
    if(!ends){band(l,h,r,k,col,mode,n,t);return}
    const first=ends[slot]<0
    const l0=first?id(a,l,h,col,mode,0):ends[slot],l1=id(b,n,h,col,mode,1),r1=id(b,t,k,col,mode,2)
    const r0=first?id(a,r,k,col,mode,3):ends[slot+1]
    m.face(l0,l1,r1,r0)
    ends[slot]=l1;ends[slot+1]=r1
  }
  function branchJoined(slot,l,h,r,k,n,H,t,K,col,mode){
    if(!branchEnds){m.quad(at(g,a,l,h,A),at(g,b,n,H,B),at(g,b,t,K,C),at(g,a,r,k,D),col,mode);return}
    const first=branchEnds[slot]<0
    const l0=first?id(a,l,h,col,mode,0):branchEnds[slot],l1=id(b,n,H,col,mode,1),r1=id(b,t,K,col,mode,2)
    const r0=first?id(a,r,k,col,mode,3):branchEnds[slot+1]
    m.face(l0,l1,r1,r0)
    branchEnds[slot]=l1;branchEnds[slot+1]=r1
  }
  function branchRow(d){
    const warn=eclipseForkWarning(crest-d-1)
    for(let lane=-1;lane<=1;lane++){
      const a=g.branch.strip(d,lane,stripA),b=g.branch.strip(d+2,lane,stripB),base=(lane+1)*14
      // City side is the reverse of the authored Cathedral lateral x:
      // the Gothic warm bank is positive, Neon is central, Astral is negative.
      const ink=lane===1?0xe9b789:lane===0?0xff739b:0x79c4f6
      branchJoined(base,a.min,.033,a.max,.033,b.min,.033,b.max,.033,ink,11)
      for(const sign of [-1,1]){
        const x=sign<0?a.min:a.max,X=sign<0?b.min:b.max
        const u=sign<0?a.minRailScale:a.maxRailScale,v=sign<0?b.minRailScale:b.maxRailScale
        const slot=base+(sign<0?2:8)
        branchJoined(slot,x,height(-.3,u),x,height(.83,u),X,height(-.3,v),X,height(.83,v),steel,4)
        branchJoined(slot+2,x,height(mouthGuardHeight,u),x+sign*mouthGuardWidth*u,height(mouthGuardHeight,u),
          X,height(mouthGuardHeight,v),X+sign*mouthGuardWidth*v,height(mouthGuardHeight,v),0x927c99,4)
        branchJoined(slot+4,x-sign*.014*u,height(.58,u),x-sign*.014*u,height(.71,u),
          X-sign*.014*v,height(.58,v),X-sign*.014*v,height(.71,v),ink,2)
        // The paint is a non-colliding deck overlay (1.2cm off asphalt).
        // It warns before the internal rail exists; no outer-edge changes.
        if(warn&&(lane===0||lane*sign<0)){
          band(x-sign*.48,.045,x-sign*.98,.045,0xffcf54,2,X-sign*.48,X-sign*.98)
          if(d%8<4)band(x-sign*1.27,.045,x-sign*1.66,.045,0xffcf54,2,X-sign*1.27,X-sign*1.66)
        }
      }
      if(d!==approach&&d%8<4){
        const mid=(a.min+a.max)*.5,next=(b.min+b.max)*.5
        band(mid-.087,.055,mid+.087,.055,ink,2,next-.087,next+.087)
      }
    }
  }
  for(let d=from;d<to;d+=2){
    if(sliced&&!(d%8))yield
    point(g,d+2,b)
    const w=a.width,W=b.width
    const divided=g.branch&&d>=approach&&d<crest
    if(divided){
      if(d===approach)ends?.fill(-1)
      branchRow(d)
    }else joined(0,-w,.033,w,.033,g.ink,11,-W,W)
    if(d===approach||d===crest){
      // Each timing line serves as the finish and the opposite start.
      // Continue the checks across the full width of the summit bay.
      const mid=point(g,d+.63),lip=point(g,d+1.26)
      const half=Math.round(w/.72)
      for(let i=-half;i<half;i++){
        const l=i*w/half,r=(i+1)*w/half
        m.quad(at(g,a,l,.066,A),at(g,mid,l,.066,B),at(g,mid,r,.066,C),at(g,a,r,.066,D),i%2?0xfef1ea:0x100b23,i%2?2:4)
        m.quad(at(g,mid,l,.066,A),at(g,lip,l,.066,B),at(g,lip,r,.066,C),at(g,mid,r,.066,D),i%2?0x100b23:0xfef1ea,i%2?4:2)
      }
      for(const side of [-1,1]){
        const [x,y,z]=at(g,a,side*(w+.15),0)
        m.box(x,y,z,.32,4.2,.35,steel,4)
        m.box(x,y+1,z,.35,3.04,.4,g.ink,2)
        m.box(x,y+4.16,z,.46,.17,.48,0xffefb5,2)
      }
    }else if(g.index===16&&d>=approach&&d<crest){
      // Six lanes share the physical wide ribbon. Their across-road
      // coordinates follow the same taper as the approach and summit;
      // keep the unmodified original line in the narrow entrance.
      if(d%8<4)for(let lane=-2;lane<=2;lane++){
        const l=w*lane/3,r=W*lane/3,ink=lane===0?0xff94d3:0x9fddeb
        band(l-.055,.055,l+.055,.055,ink,2,r-.055,r+.055)
      }
    }else if(!divided&&d<crest-44&&d%8<4){
      band(-.087,.055,.087,.055,0xffd388,2)
    }
    if(divided){const last=a;a=b;b=last;continue}
    for(const side of [-1,1]){
      const light=side===1?g.ink:cyan
      const x=w*side,X=W*side
      const hi=d>=18&&d<98
      const slot=side<0?2:8
      joined(slot,x,-.3,x,.83,steel,4,X,X)
      joined(slot+2,x,mouthGuardHeight,x+side*mouthGuardWidth,mouthGuardHeight,0x927c99,4,X,X+side*mouthGuardWidth)
      joined(slot+4,x*.998,.58,x*.998,.71,light,2,X*.998,X*.998)
      if(!hi){
        if(d<90)band(x+mouthGuardWidth*side,-.51,x+mouthGuardWidth*side,mouthGuardHeight,steel,4,X+mouthGuardWidth*side,X+mouthGuardWidth*side)
        if(d>=98&&d%8===0){
          if(a.banked){
            const [sx,y,z]=at(g,a,x,.82,A)
            m.box(sx,y,z,.18,.24,.18,0xffc18c,2)
          }else m.box(a.x-x*a.fz,a.y+.82,a.z+x*a.fx,.18,.24,.18,0xffc18c,2)
        }
        continue
      }
      band(x,.78,x,3.8,0x443353,4)
      band(x,3.8,3.9*side,6.12,0x2a2046)
      band(x*.997,1.3,x*.997,1.43,light,2)
      if(d%8<4)band(4.4*side,5.63,4.21*side,5.8,0xffe9ad,2)
      if(d%6===0){
        const z=a.z
        m.box(g.x+x,a.y+.86,z,.31,3.26,.49,0x241d3f)
        m.box(g.x+x*.97,a.y+.86,z,.11,3.13,.14,light,2)
        m.quad([g.x+x*.97,a.y+3.99,z],[g.x+3.8*side,a.y+6,z],
          [g.x+3.8*side,a.y+5.88,z],[g.x+x*.97,a.y+3.84,z],light,2)
      }
    }
    if(d>=18&&d<98){
      band(-3.9,6.12,3.9,6.12,0x15122b)
      if(d%6===0)band(-.16,6.09,.16,6.09,g.ink,2)
    }
    const last=a;a=b;b=last
  }
  if(sliced&&to===end)yield
  if(to===end)overlook(m,g,a)
}

export function paintMouth(m,g,inner=false){
  deck(m,g,0,inner?approach:98)
  const {x,dir,ink}=g,z=g.z+dir*18,y=mouthHeight(g,18)
  for(const k of [-1,1]){
    for(const i of [0,1,2]){
      const depth=i*3,base=mouthHeight(g,18+depth)
      m.box(x+k*7.2,base-1,z+depth*dir,1.53,9.7-i*.49,1.58,0x322745,4)
      m.box(x+k*6.92,base+.09,z+(depth-.84)*dir,.27,7-i*.35,.18,i===0?ink:cyan,2)
    }
    // A wide V of illuminated arrows points up the slip road.
    for(let i=0;i<3;i++){
      const d=3+3*i,o=point(g,d),t=point(g,d+2)
      const u=point(g,d+.63),v=point(g,d+2.63)
      m.quad(at(g,o,k*4.86,.078),at(g,t,k*2.9,.078),at(g,v,k*2.9,.078),at(g,u,k*4.86,.078),ink,2)
    }
  }
  m.box(x,y+6.11,z,16.9,2.4,1.87,steel,4)
  m.box(x,y+8.54,z,17.64,.18,2.32,ink,2)
  m.box(x,y+6.03,z,13,.13,2.06,0xffeed4,2)
  const sx=dir*6.14,sz=z-dir*.96
  m.quad([x+sx,y+6.29,sz],[x-sx,y+6.29,sz],[x-sx,y+8.36,sz],[x+sx,y+8.36,sz],0xffffff,passSignKind+g.index)
  if(inner)return
  // Buttresses conceal the sloping deck when approaching from a side street.
  for(let d=18;d<90;d+=6){
    const z=g.z+dir*(d+3),h=mouthHeight(g,d+6)+6.52
    for(const k of [-1,1]){
      const x=g.x+k*7.08
      m.box(x,y-3,z,1.32,h-y+3,6.02,0x433359,4)
      m.box(x,y-2,z-dir*2.5,1.6,h-y+2.2,.53,steel,4)
      m.box(x,h-1.11,z,1.4,.15,5,ink,2)
    }
    m.box(x,h-.41,z,14,.62,6.1,steel,4)
  }
  m.box(x,y-3,g.z+dir*89.7,14,18.43,.58,steel,4)
  // The valley beyond is not resident yet. Fade the end of the bore
  // into daylight instead of showing the back of the retaining wall.
  const far=point(g,87)
  m.quad(at(g,far,-7,-1),at(g,far,7,-1),at(g,far,7,7),at(g,far,-7,7),ink,32)
}

function overlook(m,g,a){
  const {x,y,z}=a,w=a.width
  m.box(x,y-.88,z,2*w,.99,.49,steel,4)
  for(const k of [-1,1]){
    m.box(x,y+k*.23+.48,z,2*w,.1,.23,k>0?g.ink:cyan,2)
    for(let i=0;i<5;i++){
      const r=x+k*(w-2-i*1.98)
      m.box(r,y,z,.48,2.7+.66*i,.53,steel,4)
      m.box(r,y+2.26+i*.66,z,.52,.72,.56,g.ink,2)
    }
  }
  // Three rows of inlaid chevrons peel away from the turnaround.
  // Metallic hollow fins surround the lens and give it parallax on approach.
  const gate=point(g,returnGate.d),side=returnGate.side
  const rim=(angle,r,d)=>at(g,gate,side+r*Math.cos(angle),2.48+r*Math.sin(angle))
    .map((v,i)=>i===2?v+d*g.dir:v)
  for(let i=0;i<30;i++){
    const t=-.42+i*(Math.PI+.84)/30,b=t+.095
    const l=4.96+.64*(i%3===0?1:.2)
    m.quad(rim(t,4.59,-.34),rim(b,4.59,-.34),rim(b,l,-.46),rim(t,l,-.46),steel,4)
    m.quad(rim(t,4.59,-.34),rim(b,4.59,-.34),rim(b,4.59,.41),rim(t,4.59,.41),g.ink,2)
    m.quad(rim(t,l,-.46),rim(b,l,-.46),rim(b,l+.079,-.47),rim(t,l+.079,-.47),i%3?g.ink:cyan,2)
  }
  for(const k of [-1,1]){
    for(let i=0;i<4;i++){
      const d=crest+10+i*3,o=point(g,d),t=point(g,d+1.6)
      const u=point(g,d+.52),v=point(g,d+2.12)
      const z=side+(3-i)*1.12
      m.quad(at(g,o,z+k*2.7,.067),at(g,t,z,.067),at(g,v,z,.067),at(g,u,z+k*2.7,.067),i%2?cyan:g.ink,2)
    }
  }
  // Light ribbon over the far railing. Beneath it the entire pad is drivable.
  const vz=z-.22*g.dir
  const arc=(t,r)=>[x+g.dir*r*Math.cos(t),y+3+r*Math.sin(t),vz]
  for(let i=0;i<24;i++){
    const t=i*Math.PI/24,next=(i+1)*Math.PI/24
    m.quad(arc(t,2.8),arc(next,2.8),arc(next,2.34),arc(t,2.34),g.ink,2)
  }
  for(const k of [-1,1])m.box(x+k*2.57,y+1.55,vz,.47,1.51,.22,g.ink,2)
  const tip=x+g.dir*2.57
  m.quad([tip-.95,y+1.89,vz-.19*g.dir],[tip+.95,y+1.89,vz-.19*g.dir],
    [tip,y+.94,vz-.19*g.dir],[tip,y+.94,vz-.19*g.dir],0xffebce,2)
  for(let d=crest+10;d<end;d+=5){
    const q=point(g,d)
    for(const k of [-1,1])m.box(q.x+k*(q.width+.54),q.y-.7,q.z,.26,2.49,.25,k===1?rose:cyan,2)
  }
}
