import {lyraRockSpurs} from './rock-footprints.js'
// Silhouettes sit in the street tiles. Base footprints come from blocks.js.
// All ornament above the main carriageway starts above the driving envelope.
import {templeBay,templeFacing} from './asterion-finish.js'
import {asterionPortico} from './asterion-portico.js'
import {heliosTempleBody} from './helios-frontage.js'
import {gateTile} from './climbs.js'
import {statues} from './keep-plan.js'
import {paintOrchidWash} from './orchid-wash-art.js'
import {paintSirenDunes} from './siren-dune-art.js'
import {paintSkylineCrown} from './skyline-crowns.js'
import {paintTapeBeach} from './tape-beach-art.js'
import {paintTapeBandstand} from './tape-beach-bandstand.js'
import {paintDrownedPierInlays} from './drowned-hall-inlays.js'
import {lyraShrines,relayFootbridges} from './site-solids.js'
import {paintWindglass,paintWindglassStation} from './biome-windglass.js'
import {oceanDepth,size,block,street,hash,gates,elevation,region,hairpin} from './atlas.js'
const pi=Math.PI,sides=[-1,1]
const gold=0xffc868,ivory=0xffe6ce,black=0x211831,rose=0xff469c,aqua=0x59fbff
const circle=(x,y,z,r,a,depth=r)=>[x+r*Math.cos(a),y,z+depth*Math.sin(a)]
export function band(m,x,y,z,lower,upper,h,n,color,k=0,ratio=1,spin=0){
  let a=spin
  for(let i=1;i<=n;i++){
    const b=spin+2*pi*i/n
    m.quad(circle(x,y,z,lower,a,lower*ratio),circle(x,y,z,lower,b,lower*ratio),
      circle(x,y+h,z,upper,b,upper*ratio),circle(x,y+h,z,upper,a,upper*ratio),color,k)
    a=b
  }
}
export function line(m,a,b,width,color,k=2){
  const [x,y,z]=a,[X,Y,Z]=b
  const dx=X-x,dy=Y-y,dz=Z-z
  const scale=width*.5/Math.max(.0001,Math.hypot(dx,dy,dz))
  const ox=scale*(Math.abs(dx)>Math.abs(dz)?dy:0),oy=-scale*(Math.abs(dx)>Math.abs(dz)?dx:dz)
  const oz=scale*(Math.abs(dx)>Math.abs(dz)?0:dy)
  const v=([u,v,w],t)=>[u+ox*t,v+oy*t,w+oz*t]
  m.quad(v(a,-1),v(b,-1),v(b,1),v(a,1),color,k)
}
export function arc(m,x,y,z,r,w,color,tilt=0,cut=0,span=pi*2,n=36,ratio=1,k=2){
  const v=(a,s)=>[x+(r+s)*Math.cos(a),y+ratio*(r+s)*Math.sin(a)*Math.cos(tilt),z+ratio*(r+s)*Math.sin(a)*Math.sin(tilt)]
  for(let i=0;i<n;i++){
    const a=cut+span*i/n,b=cut+span*(i+1)/n
    m.quad(v(a,-w),v(a,w),v(b,w),v(b,-w),color,k)
  }
}
export function gem(m,x,y,z,w,h,color,k=7){
  for(let i=0;i<6;i++)m.quad([x,y-h,z],circle(x,y,z,w,i*pi/3),[x,y+h,z],circle(x,y,z,w,(i+1)*pi/3),color,k)
}
function olympian(m,x,y,z,r,h,night){
  const stone=night?0x49446e:ivory,trim=night?aqua:gold
  const lift=.48*r
  m.box(x,y,z,2.52*r,lift,2.52*r,stone,4)
  band(m,x,y+lift,z,1.22*r,.98*r,r*.45,12,stone,4)
  band(m,x,y+.9*r,z,r,.79*r,h-2.03*r,14,stone,5)
  for(const a of [y+.91*r,y+h-1.21*r])band(m,x,a,z,r,r,.14*r,14,trim,2)
  band(m,x,y+h-1.09*r,z,.85*r,1.37*r,.74*r,12,stone,4)
  m.box(x,y+h-r*.4,z,2.82*r,.34*r,2.82*r,stone,4)
  m.box(x,y+h-r*.11,z,2.6*r,.11*r,2.6*r,trim,2)
}
function temple(m,b){
  const {x,y,z,w,d,h,kind,top:t,area}=b
  if(kind==='column'){
    if(asterionPortico(m,b))return
    const deep=area===1
    olympian(m,x,y,z,.47*w,h,deep)
    if(deep){
      gem(m,x,t+2,z,1.58,4,0x77edff)
      m.glow(x,t+2,z,aqua,12)
      const dir=Math.sign(x)
      for(let j=0;j<3;j++){
        const s0=[x,t-2.4*j,z],t0=[dir*(7+j*3),t+9-2.8*j,z]
        line(m,s0,t0,.66,0x7bb3de,4)
        line(m,t0,[0,t0[1]+1.5,z],.41,aqua)
      }
    }else{
      m.box(x,t,z,3.8,.85,15,ivory,4)
      m.box(x,t+.66,z,4.14,.2,15,gold,2)
      gem(m,x,t+2,z,.86,1.8,gold)
      m.glow(x,t+2,z,0xff9834,8)
    }
    return
  }
  const bodyMode=m.templeFinish?templeFacing:4
  if(!heliosTempleBody(m,b,bodyMode))m.box(x,y,z,w,h,d,0xf5caaa,bodyMode)
  m.box(x,t-.09,z,w*1.03,.86,d*1.03,ivory,4)
  const r=Math.min(w,d)*.05
  for(const side of sides){
    const zz=z+side*d*.5
    for(let i=-2;i<=2;i++){
      const xx=x+w*i*templeBay
      band(m,xx,y,zz,r,r*.79,h,8,ivory,5)
    }
    m.quad([x-w*.554,t+.44,zz],[x+w*.554,t+.44,zz],[x+.6,t+4.8,zz],[x-.6,t+4.8,zz],0xefad72,4)
    for(const dir of sides){
      const zz0=zz+side*.3
      line(m,[x,t+4.68,zz0],[x+w*.54*dir,t+.64,zz0],.48,ivory)
    }
    gem(m,x,t+2.28,zz,.92,1.44,gold)
  }
  for(const dir of sides)m.quad([x,t+4.9,z-d*.555],[x+dir*w*.56,t+.74,z-d*.555],
    [x+dir*w*.56,t+.74,z+d*.555],[x,t+4.9,z+d*.555],0x773455,4)
}
function spire(m,b){
  const {x,y,z,w,d,h,top:t}=b
  const r=w*.52
  m.box(x,y,z,w,h,d,0x2d1f48,4)
  band(m,x,t,z,r*1.3,0,Math.min(w*2.85,24),8,0x40245d,4,d/w,pi/8)
  m.box(x,t-.18,z,w*1.12,.39,d*1.12,0xdb80ef,2)
  for(const side of sides){
    const zz=z+side*(d*.5+.16)
    for(const dir of sides){
      const xx=x+dir*w*.47
      m.box(xx,y,zz,.094*w,h+1,.12*d,0x312a56,4)
      gem(m,xx,t+1,zz,.062*w,.71*w,0xba79fa)
    }
    const top=t-h*.18
    const l=w*.33
    m.quad([x-l,y,zz],[x+l,y,zz],[x+l,top,zz],[x-l,top,zz],0xd742db,6)
    for(const dir of sides)line(m,[x+l*dir,top,zz],[x,t-.61,zz],.23,0xee99ff)
  }
}
function truncatedRock(m,b){
  const {x,y,z,w,h,d,top:t,area,serial:s}=b
  const floral=area===0,purple=area===6
  const tint=purple?0x39365f:floral?0x75468d:0x16568a
  const r=w*.56
  band(m,x,y,z,r*1.12,r*.88,h*.84,8,tint,4,d/w)
  band(m,x,t-.16*h,z,.88*r,.62*r,h*.16,8,tint,4,d/w)
  band(m,x,t,z,.62*r,0,0,8,purple?0x675483:0x306c84,4,d/w)
  if(purple){
    for(const v of lyraRockSpurs(b))band(m,x+v.x,y,z+v.z,v.r,0,v.h,5,0x343150,4)
    return
  }
  for(let i=0;i<4;i++){
    const a=pi*.5*i+.4
    const xx=x+Math.sin(a)*.37*w,zz=z+Math.cos(a)*.37*d
    const l=(.31+hash(s*9+i)*.76)*h
    gem(m,xx,t-.27*h,zz,r*.23,l*.72,floral?0xc278ec:0x00cefe)
  }
}
export function carved(m,b){
  if(b.kind==='marble'||b.kind==='column')temple(m,b)
  else if(b.kind==='spire')spire(m,b)
  else if(b.kind==='rock')truncatedRock(m,b)
  else return false
  return true
}
// Concentric ribs around the central sanctuary join the twelve solid spires.
function basilica(m){
  for(let i=0;i<12;i++){
    const a=pi*(i+.5)/6
    const point=(u,y,r=62)=>circle(480,y,480,r,a+u*pi/6)
    const center=point(.5,33)
    for(const s of [-1,1]){
      const root=point(.5+.5*s,8)
      const shoulder=point(.5+.4*s,24)
      const middle=point(.5+.25*s,30)
      for(const [p,q] of [[root,shoulder],[shoulder,middle],[middle,center]]){
        line(m,p,q,2.64,0x412558,4)
        line(m,[p[0],p[1]-1.35,p[2]],[q[0],q[1]-1.35,q[2]],.14,0xff78d3)
      }
    }
    const tip=point(0,39,62)
    gem(m,...tip,.53,5,0xab52e2)
    gem(m,...center,1.3,3.29,0xbb64ff)
    m.glow(...center,0xfc6cff,10)
    // Swept flying buttress.
    line(m,point(0,12,62),point(0,43,33),1.25,0x623170,4)
    line(m,point(0,43,33),point(0,53,18),.44,0xf494ff)
  }
  arc(m,480,35,480,47,.42,0xff5bb4,1.41)
  arc(m,480,34,480,46,.14,0x9fe5ff,1.41)
  for(const r of [12,16,19,23])arc(m,480,31,480,r,r===16?.5:.2,r===16?0xff94d3:0x935dec,.1,0,pi*2,52)
  for(let i=0;i<12;i++){
    const a=i*pi/6,x=480+Math.cos(a)*17,y=31+Math.sin(a)*17
    arc(m,x,y,480,4.33,.16,0xfc9cff,0,0,pi*2,16)
    gem(m,x,y,480,1.3,2.46,0xca41ff)
  }
  gem(m,480,31,480,11,14,0x210f3b)
  gem(m,480,31,489,2,8,0xff7ac4)
  m.glow(480,31,491,0xff2eab,42)
}
function flower(m,x,z,h,color,turn){
  const y=elevation(x,z)
  m.brush(x,z,h*.42,h*.55,0,.8)
  m.brush(x,z,h*.41,h*.45,1,.93)
  const top=y+h
  const w=h*.57
  const teal=0x35b9ac
  band(m,x,y-1,z,h*.065,h*.037,h+1,7,0x337984,4)
  for(let j=0;j<2;j++)for(let i=0;i<7;i++){
    const a=i*2*pi/7+turn+j*.36
    const pt=(d,v,t=0)=>circle(x,top+h*(v-.14*j),z,d*w*(1-.18*j),a+t)
    const tint=j?0x496cc2:color
    const o=pt(.025,0),b=pt(.51,.17),tip=pt(1,.1+Math.sin(i*17+turn)*.1)
    for(const s of sides){
      const l=pt(.58,.093,s*.39)
      m.quad(o,l,pt(.86,.06,s*.21),tip,tint,10)
      m.quad(o,b,tip,l,j?0x604ac4:0xff7fef,10)
    }
    line(m,o,tip,.037*h,j?0x564fbd:0xffcbfa)
    if(!j){
      const drop=pt(.95,-(.14+.24*hash(112*x+i)))
      line(m,tip,drop,.046,0xe67bfa)
      gem(m,...drop,.28,.84,color)
      m.glow(...drop,color,3.8)
      const mid=pt(.02,-.45)
      const leaf=pt(.83,-.27)
      m.quad(mid,pt(.45,-.27,.32),leaf,pt(.47,-.28,-.35),teal,10)
      const head=pt(.54,-.58),f=pt(.31,-.48,.21)
      m.quad(pt(.01,-.8),f,head,pt(.36,-.63,-.17),0x6bbfa0,10)
    }
  }
  gem(m,x,top+.018*h,z,.15*h,.31*h,0xffbc69)
  m.glow(x,top-1,z,0xff71db,h)
}
function shrine(m,{x,z,y,span:w,bases,posts}){
  for(const [i,s] of sides.entries()){
    m.brush(x+w*s,z,3.8,6,0,.9)
    const post=posts[i],base=bases[i]
    m.box(post.x,post.y,z,post.w,post.h,post.d,0xcd2c3b,4)
    m.box(base.x,base.y,z,base.w,base.h,base.d,0x25183c)
    m.box(x+w*s,y+8.96,z,1.15,.42,1.4,gold,2)
    for(let j=0;j<3;j++){
      const a=[x+w*s*(1+j*.162),y+10+.107*j*j,z]
      const b=[x+w*s*(1+(j+1)*.162),y+10+.107*(j+1)*(j+1),z]
      line(m,a,b,.87,black,4)
      line(m,[a[0],a[1]-.46,z],[b[0],b[1]-.46,z],.18,rose)
    }
  }
  m.box(x,y+7.86,z,w*2.41,.63,1.12,0xe74646,4)
  m.box(x,y+9.36,z,w*2.45,.82,1.2,0xdf4347,4)
  m.box(x,y+9.94,z,2*w,.39,1.4,black,4)
  m.box(x,y+7.92,z,1.6,2.1,1.52,0x261532)
  gem(m,x,y+8.85,z+.8,.53,.9,gold)
  m.glow(x,y+8.8,z+1,0xff733e,5)
}
export function pineModel(m){
  const x=0,y=0,z=0,h=10
  m.box(x,y,z,.32,h*.65,.31,0x211735)
  for(let i=0;i<4;i++){
    const r=(.24-i*.036)*h
    const base=y+(.19+i*.166)*h
    const pt=j=>circle(x,base+(j%2?.089*h:0),z,r*(j%2?.62:1),j*pi/6+i*.35)
    const high=[x,base+.376*h,z]
    for(let j=0;j<12;j+=2){
      m.quad(pt(j),pt(j+1),high,pt(j+11),i===3?0x2d3d69:j%4?0x202c55:0x171f46,4)
    }
  }
}
function liftIsland(m,x,y,z,r){
  band(m,x,y,z,r,.61*r,-.63*r,9,0x733868,4)
  band(m,x,y-.63*r,z,.61*r,.048*r,-r*.51,9,0x442d56,4)
  band(m,x,y-.06*r,z,r,1.02*r,.13*r,9,0xff55ad,2)
  band(m,x,y+.07*r,z,1.02*r,0,.03*r,9,0x457775)
  for(let i=0;i<3;i++){
    const a=pi*.2+i*.64
    const start=circle(x,y+.06*r,z,r*1.04,a)
    const end=circle(x,y+.06*r,z,r*1.04,a+.37)
    const fall=([px,,pz])=>{
      const tx=px+.09*(px-x),tz=pz+.09*(pz-z)
      return [tx,elevation(tx,tz)-1.5,tz]
    }
    const [fx,,fz]=fall(start)
    m.brush(fx,fz,r*.63,r*.48,2,.97)
    m.glow(fx,elevation(fx,fz)+.36,fz,aqua,4)
    m.quad(fall(start),fall(end),end,start,0x348acf,9)
    m.glow(...start,aqua,4)
  }
  for(const s of [-1,0,1])gem(m,x+r*s*.49,y+r*.25,z,r*.23,r*(s?.56:.78),s?rose:aqua)
}
function observatory(m,x,z){
  for(const r of [43,48,53]){
    arc(m,x,25,z,r,r===48?.79:.26,r===43?aqua:r===48?0x2e1744:rose,pi*.55,0,pi*2,64)
  }
  for(let i=0;i<16;i++){
    const a=i*pi/8,xx=x+48*Math.cos(a),zz=z+48*Math.sin(a)
    const y=25+48*Math.sin(a)*Math.cos(pi*.55)
    gem(m,xx,y,zz,i%4?.8:2,i%4?3.5:6.8,i%2?rose:aqua)
    m.glow(xx,y,zz,i%2?rose:aqua,9)
  }
  // An armillary sculpture visible from each of the four approaches.
  for(const f of [.37,1.78,-.32])arc(m,x,27,z,15,.27,f>1?aqua:gold,f)
  gem(m,x,27,z,7,13,rose)
  gem(m,x,27,z+4,3.8,8,0xffcb65)
  m.glow(x,27,z+7,0xff5348,38)
}
function overpass(m,{x,z,index,piers}){
  // The footbridges leave a clear view of the next slalom gate.
  for(const [i,side] of sides.entries()){
    const c=side===1?aqua:rose
    const y=13+(index%2)*2
    m.brush(x+side*13,z,7,10,side===1?2:1,.95)
    const pier=piers[i]
    m.box(pier.x,pier.y,z,pier.w,pier.h,pier.d,black,4)
    m.box(x+side*14.37,0,z,.38,y+3.3,2.27,c,2)
    m.box(x+side*13.8,y+1,z,6.3,2,.81,black)
    m.box(x,y,z+1.6*side,37,1.2,.19,0x552c62,4)
    m.box(x,y,z+1.73*side,37,.14,.15,c,2)
    for(let i=0;i<5;i++){
      const d=x+side*(4+i*1.98)
      line(m,[d,y+1,z+1.72],[d+side,y,z+1.72],.37,c)
      line(m,[d+side,y,z+1.72],[d+side*2,y+1,z+1.72],.11,c)
    }
    m.box(x+side*15,y+4.38,z,1.47,.41,2,c,2)
    m.glow(x+side*14.2,y,z+2,c,12)
    m.glow(x+side*14.2,2,z+1,c,8)
    if(side===1){
      m.box(x,y-.25,z,37,.34,3.39,black)
      m.box(x,y+1.18,z,37,.27,3.39,black)
      marquee(m,x,y-.82,z+1.91,8.7,3.1,index%2?1:0)
    }
  }
}
export function marquee(m,x,y,z,w,h,sign,dir=1){
  const a=w*.5*dir
  m.quad([x-a,y,z],[x+a,y,z],[x+a,y+h,z],[x-a,y+h,z],0xffffff,12+sign)
}
// Robed lantern bearers frame the causeway. Three folded rows of bronze
// feathers turn toward the road, with an empty hood above a hanging censer.
function guardian(m,{x,z,side:s}){
  const plum=0x251739,ash=0x595879,rim=0xffce81
  band(m,x,-.16,z,2.77,2.37,1.18,8,plum,4)
  band(m,x,.97,z,2.36,2.18,.18,8,rim,2)
  band(m,x,1.1,z,2.17,1.84,1.19,8,0x44405f,4)
  m.brush(x,z,6,6,0,.91)
  const v=(a,h,l)=>[x+a*s,h,z+l]
  const robe=(i,k)=>{
    const a=pi*i/10
    const l=(k?.91:1.75)*(i%2?.87:1)
    return v(l*Math.cos(a)-.36*k,2.17+5.23*k,l*Math.sin(a)-k*.29)
  }
  for(let i=0;i<20;i++)m.quad(robe(i,0),robe(i+1,0),robe(i+1,1),robe(i,1),i%2?plum:ash,4)
  for(const dir of sides){
    const a=v(dir*.84,7.63,0),b=v(dir*.51-.91,6.35,1.48)
    line(m,a,b,1.25,ash,4)
    line(m,b,v(-1.32,6.77,1.86),.85,plum,4)
    line(m,v(dir*1.04-.36,7.65,.21),v(-1.37,6.29,1.9),.139,rim)
    const hood=v(-.93+dir*.94,8.46,.32)
    const tip=v(-.68,9.82,-.24)
    m.quad(v(dir*1.17-.33,7.17,.23),hood,tip,v(.77*dir,7.56,-.88),0x55406f,4)
    line(m,hood,tip,.11,rim)
    line(m,hood,v(-.44+dir*1.01,7.19,.86),.11,rim)
  }
  band(m,x-.8*s,7.67,z,1.03,.49,1.73,8,0x100c27,4)
  arc(m,x-.68*s,9.02,z-.12,1.71,.064,rim,0,0,2*pi,26)
  arc(m,x-.68*s,9.02,z-.19,1.95,.031,0xbd87fd,0,0,2*pi,27)
  for(let i=0;i<13;i++){
    const a=pi*(i-2)/8
    line(m,circle(x-.68*s,9.02,z-.09,1.72,a,0).map((w,j)=>j===1?w+1.72*Math.sin(a):w),
      [x-.68*s+2.42*Math.cos(a),9.02+2.42*Math.sin(a),z-.09],.063,rim)
  }
  // The leading edge is taller and curved. Each feather has a raised rib.
  for(let row=0;row<3;row++)for(let i=0;i<9;i++){
    const h=14.44-.72*i-1.42*row
    const reach=4.36+3.99*Math.sin(.28*i)-.64*row
    const a=v(.18,5.96-.19*row,-.76)
    const b=v(reach*.49,h*.64+1.04,-1.47+.65*row)
    const c=v(reach,h,-1.72+row*.65-1.2*Math.cos(i*.51))
    const d=v(reach*.45,h*.64+2.13,-1.33+.65*row)
    const e=v(reach*.42,h*.64+1.39,-1.17+.65*row)
    m.quad(a,b,c,e,row===2?0x997bb6:0x594b78,4)
    m.quad(a,d,c,e,row===2?0x473669:0x261939,4)
    line(m,b,c,i%3?.066:.118,i%3?0x9989e6:rim)
  }
  const lamp=x-s*1.49
  line(m,[lamp,6.55,z+1.94],[lamp,4.91,z+1.94],.09,rim)
  gem(m,lamp,4.88,z+1.94,.56,1.34,0xffb55b)
  band(m,lamp,4.07,z+1.94,.42,.66,.23,7,rim,2)
  m.glow(lamp,4.88,z+2,0xffa335,9.5)
  m.glow(x-.68*s,9.02,z,0xc979ff,12)
  m.brush(lamp,z+1.94,8,11,3,1)
}
export function streetscape(m,c){
  const here=(x,z)=>x>=c.x-block*.5&&x<c.x+block*.5&&z>=c.z-block*.5&&z<c.z+block*.5
  paintTapeBeach(m,c)
  paintTapeBandstand(m,c)
  if(here(480,480))basilica(m)
  for(const s of statues)if(here(s.x,s.z))guardian(m,s)
  for(const side of sides)for(const z of [338,531,594,666]){
    const x=480+side*(z===531?87:104)
    if(!here(x,z))continue
    liftIsland(m,x,52+8*Math.sin(.71*z),z,10+6*hash(z*side))
  }
  if(here(0,0))observatory(m,0,0)
  for(const g of gates)if(g.event==='seeds'){
    for(const s of sides){
      const x=g.x+s*(18+3*g.order),z=g.z+6*s
      if(here(x,z))flower(m,x,z,(s>0?32:22)+g.order*3,[0xff75da,0xc17bff,0x72ffff][g.order],g.order+s)
    }
  }
  if(here(-480,0)){
    arc(m,-480,19,0,19,.47,gold,.136,0,pi,38)
    arc(m,-480,19,0,20,.14,ivory,.136,0,pi,38)
    for(const side of sides)line(m,[-480+side*19,19,0],[-480+side*22,14,0],1.28,ivory,4)
    gem(m,-480,30,0,2.4,6,gold)
    m.glow(-480,30,3,0xffbd41,20)
  }
  for(const [x,z,y,r] of [[-64,414,32,14],[79,351,46,19],[38,502,29,11],
    [-82,575,39,19],[118,644,32,8],[-572,36,49,22],[-419,-17,29,11],[-412,151,35,15]]){
    if(here(x,z))liftIsland(m,x,y,z,r)
  }
  for(const site of lyraShrines)if(here(site.x,site.z))shrine(m,site)
  for(const site of relayFootbridges)if(here(site.x,site.z))overpass(m,site)
  const zone=region(c.x,c.z)
  if(!paintWindglass(m,c)&&!paintSirenDunes(m,c)&&!paintOrchidWash(m,c))horizon(m,c,zone)
  paintWindglassStation(m,c)
  if(zone===0)for(let i=0;i<3;i++){
    const x=c.x+(hash(c.x+63*c.z+17*i)-.5)*101,z=c.z+(hash(73*c.x+i+c.z)-.5)*113
    if(street(x,z)<16)continue
    flower(m,x,z,6+hash(i+751*c.z+c.x)*14,i===1?0x9fe5ff:0xff9bfa,c.x*.35)
  }
}

// One baked skyline accent per selected block. No extra scene nodes.
function horizon(m,c,zone){
  const {x,z,seed}=c,phase=hash(seed+961),k=hash(seed*83+11)
  const y=elevation(x,z)+36+phase*38
  if(oceanDepth(x,z)>.5){
    // A whale-sized nave curving through the northern seam.
    if(x===60&&Math.abs(z)>670){
      for(const s of sides)for(let j=0;j<4;j++){
        const at=z-45+j*30,t=at<0?at:at-size
        const r=24+7*Math.sin(t*.015)
        const tint=j===0?0xffce88:aqua
        arc(m,0,2,at,r,1.08,0x285583,0,s>0?0:pi*.59,pi*.41,12,1.32,4)
        arc(m,0,2,at,r-.99,.109,tint,0,s>0?0:pi*.59,pi*.41,12,1.32)
        gem(m,s*r*.276,2+r*1.27,at,.95,3.7,tint)
        // The middle pearl sits in the gap between the two half-ribs.
        // Tie its crown into their actual ends rather than leaving it aloft.
        const end=pi*.41
        line(m,[s*r*Math.cos(end),2+r*1.32*Math.sin(end),at],
          [0,r*.91+4.49,at],.36,0x609ab6,4)
        if(s>0)gem(m,0,r*.91,at,1.7,4.7,0x9feaff)
      }
    }
    for(let j=0;j<5;j++){
      const X=x+32*Math.sin(seed+j*5)
      let Z=z+34*Math.cos(seed+j*7)
      // Leave the waterfront bandstand's dry plot open; its kelp is the backdrop.
      if(x===60&&z===780&&Z<780)Z=786+j*7
      if(gateTile(x,z)&&Math.abs(X-x)<18)continue
      if(Math.abs(X)>78&&Math.abs(X)<162&&[ -900,-780,1020 ].some(v=>Math.abs(v-Z)<39))continue
      const base=elevation(X,Z)
      const h=14+hash(seed+j*41)*44+base,r=3+hash(seed+j*57)*6
      const color=[aqua,0xff85c4,0x8e83ff][j%3]
      band(m,X,base-4,Z,r*.49,.66,h-base+3,6,0x245574,5)
      band(m,X,h-1,Z,.65,r,5,8,color,7)
      band(m,X,h+4,Z,r,r*.75,.34,8,ivory,2)
      for(let a=0;a<3;a++)gem(m,X+r*Math.cos(a*2.1),h+7+a*2,Z+r*Math.sin(a*2.1),.59,1+a*.68,color)
    }
    return
  }
  if(k<.39)return
  if(zone===0){
    for(let j=0;j<4;j++)gem(m,x+j*6,y+9*Math.sin(j),z+j*4,2+j*.4,7+j*2,j%2?rose:aqua)
  }else if(zone===2||zone===5){
    if(paintSkylineCrown(m,c,zone))return
    const tint=zone===2?rose:aqua
    for(let j=0;j<3;j++){
      const X=x+j*6,Y=y+j*4
      m.box(X,Y,z,3,.54,20+phase*20,black)
      m.box(X,Y+.56,z,.36,.15,20+phase*20,tint,2)
    }
  }else if(zone===3||zone===7){
    const cx=gateTile(x,z)?x+33:x
    liftIsland(m,cx,y,z,8+phase*11)
    if(zone===3)for(const s of sides)olympian(m,cx+s*4,y,z,1.5,12,false)
    else arc(m,cx,y+11,z,9,.35,rose,.35,0,pi,18)
  }else if(zone===4){
    arc(m,x,y,z,16,.21,aqua,k,0,2*pi,32)
    arc(m,x,y,z,12,.35,rose,-k,0,2*pi,28)
    gem(m,x,y,z,4,10,gold)
  }else if(zone===6){
    for(let i=0;i<6;i++)gem(m,x+i*4,y*.63+Math.sin(i)*4,z+i*5,1.25,2.2,gold,2)
  }else if(zone===8){
    band(m,x,y,z,0,8,18,8,0x463166,4)
    band(m,x,y+18,z,8,0,32,8,0x332753,5)
    arc(m,x,y+19,z,11,.31,gold,1.28)
    gem(m,x,y-4,z,1.7,6,rose)
  }
}

export function drownedHall(m,b){
  const {x,y,z,top:t,w,h,d}=b
  const west=x<0,ink=west?gold:rose,stone=west?0x465075:0x282e5b
  m.box(x,y,z,w,h,d,stone,4)
  if(b.kind==='pier'){
    paintDrownedPierInlays(m,b)
    return
  }
  for(const side of sides){
    const Z=z+side*29.3
    arc(m,x,y,Z,11.8,.34,ink,0,0,pi,24,.41)
    gem(m,x,y+2,Z,1.15,1.9,aqua)
    m.box(x,t-.31,Z,w,.27,.54,ink,2)
  }
  for(let i=-3;i<=3;i++){
    const Z=z+8*i
    m.box(x,y-.22,Z,24,.29,.8,0x151838)
    m.box(x,y-.26,Z,23,.06,.24,ink,2)
    for(const side of sides)line(m,[x+side*11.8,y-4,Z],[x+side*6,y-.24,Z],.46,aqua)
  }
  if(west){
    for(let i=0;i<6;i++)band(m,x,t+3*i,z,Math.sqrt(324-9*i*i),Math.sqrt(324-9*(i+1)**2),3,18,0x3e9da8,7)
    for(const tilt of [-.62,.62])arc(m,x,t+6,z,24,.29,gold,tilt,0,pi,32)
    gem(m,x,t+23,z,2,6,gold)
  }else{
    for(let j=-2;j<=2;j++){
      const r=5+3*Math.cos(j+z)
      band(m,x+j*10,t,z,r,0,3*r,6,0x859dff,7)
      gem(m,x+j*10,t+3*r+1,z,.87,2,rose)
    }
  }
}
