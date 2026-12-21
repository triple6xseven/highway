import {trailClear} from './trails.js'
import {biomes,influence,localBiome} from './biomes.js'
import {block,elevation,hash,street,wrap} from './atlas.js'
import {arc,band,gem,line} from './monuments.js'

const pi=Math.PI,tau=2*pi,sides=[-1,1]
const pale=0xffefb9,brass=0xb06a65,slate=0x25183a,teal=0x194462,pearl=0xffc2de
const faceted=[0x4caacf,0x765ad7,0x3e417f,0x3ba9bf,0x7365ae,0xe3b3ff]
const cold=[0x163357,0x191b3b,0x32265a,0x111f39]
const ash=[0x442f48,0x602942,0x211d37,0x281632,0x4b2646]

// Projecting petals, pointed crystal faces and cooled basalt on the same
// solid footprints keeps all vehicle, replay and breakable IDs unchanged.
function crystal(m,x,y,z,r,h,lean,ink){
  const n=6
  const v=(i,t,d=1)=>[x+t*lean+r*d*Math.cos(tau*i/n),y+t*h,z+r*d*Math.sin(tau*i/n)]
  for(let i=0;i<n;i++){
    const a=v(i,.78,.85),b=v(i+1,.78,.85)
    m.quad(v(i,0),v(i+1,0),b,a,faceted[i],7)
    m.quad(a,b,v(i+1,1,.045),v(i,1,.045),i%2?ink:faceted[(i+2)%n],7)
    if(i%2===0)line(m,a,v(i,1,.02),.085,pale)
  }
  m.glow(x+lean,y+h*.96,z,ink,1.9*r)
}
function pipes(m,x,y,z,h,r,ink,seed){
  const n=6
  for(let i=0;i<7;i++){
    const size=r*(i?.33:.42)
    const a=tau*i/n,X=x+(i?.67*r:0)*Math.cos(a),Z=z+(i?.67*r:0)*Math.sin(a)
    const H=h*(i?.23+.54*hash(seed*29+i):1)
    band(m,X,y,Z,size,size*.94,H,n,ash[(i+seed)%ash.length],4)
    band(m,X,y+H,Z,size*.94,size*.89,.21,n,ink,2)
    band(m,X,y+H+.21,Z,size*.89,0,.4,n,slate)
    if(i%2)line(m,[X+size,y+H*.47,Z],[X+size*.94,y+H,Z],.1,ink)
  }
  gem(m,x,y+h+r*.6,z,r*.27,r*.59,ink)
  m.glow(x,y+h+.6,z,ink,r*1.6)
}
function lily(m,x,y,z,r,phase,ink){
  const h=r*1.36
  for(let i=0;i<7;i++){
    const theta=i*tau/7+phase
    const v=(t,a,e)=>[x+r*t*Math.cos(theta+a),y+h*e,z+r*t*Math.sin(theta+a)]
    const a=v(.64,-.39,.45),b=v(.64,.39,.45),tip=v(1,.1,.79+.21*Math.cos(2.4*i))
    m.quad([x,y,z],a,tip,b,i%2?ink:0x597fc8,10)
    line(m,a,tip,.06,0xffd294)
    line(m,b,tip,.044,ink)
  }
  gem(m,x,y+h*.65,z,r*.2,h*.46,pale)
  m.glow(x,y+h*.75,z,ink,2.4*r)
}
function lantern(m,x,y,z,r,ink){
  band(m,x,y-r,z,.4*r,r,.92*r,6,ink,7)
  band(m,x,y-.08*r,z,r,.45*r,1.02*r,6,pale,7)
  for(const s of sides)band(m,x,y+s*.94*r,z,.55*r,.55*r,r*.12,6,brass)
  band(m,x,y-r*1.8,z,.025*r,.07*r,.81*r,4,ink,2)
  m.glow(x,y,z,ink,r*3.1)
}

// The fan profile curls forward like the inside of a chambered shell.
function shell(m,x,y,z,r,side,ink,n=11){
  const point=(u,t)=>{
    const a=u*2.35-.93
    const dist=t*(.81+.22*u)
    return [x+side*r*Math.sin(a)*dist,y+r*dist*(1.12+Math.cos(a)),z+r*(.29*t*t+.36*Math.sin(a)*t)]
  }
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n
    const A=point(a,1),B=point(b,1)
    m.quad(point(a,.021),A,B,point(b,.021),i%2?0x7562a7:0x5178a7,7)
    line(m,point(a,.035),A,.094,ink)
    line(m,A,B,.19,pearl)
  }
  gem(m,x,y+r*.73,z+r*.56,r*.32,r*.44,pearl)
  m.glow(x,y+r*.79,z+r*.72,ink,r*1.35)
}
export function carvedBiome(m,b){
  if(b.kind!=='rock'&&b.kind!=='marble')return false
  const {x,y,z,w,d,h,serial}=b
  const area=localBiome(x,z,.16+.51*hash(serial+684))
  if(!area)return false
  const r=Math.min(w,d)*.51
  const floor=y+6
  if(area.id==='opal'){
    // A fractured marble plinth under a cluster of faceted glass reeds.
    m.box(x,y,z,w,8,d,0x53476e,4)
    m.box(x,floor+1.93,z,w+.14,.21,d+.14,area.ink,2)
    for(let i=-1;i<=1;i++)crystal(m,x+i*w*.29,floor+2,z,r*.35,(h-7)*(.76+hash(serial+i)*.5),i*r*.31,
      i?area.ink:area.accent)
  }else if(area.id==='kiln')pipes(m,x,y,z,h,r,area.ink,serial)
  else if(area.id==='fen'){
    band(m,x,y,z,r*1.28,r*.83,h,8,cold[serial%4],4,d/w)
    band(m,x,y+h,z,r*.87,0,.38,8,teal)
    lily(m,x,y+h,z,r*.86,serial,area.ink)
    for(let i=0;i<5;i++){
      const a=i*tau/5
      const ax=x+Math.sin(a)*r*.9,az=z+Math.cos(a)*r*.9
      const len=(h-6)*(.28+.55*hash(serial+i))
      line(m,[ax,y+h,az],[ax,y+h-len,az],.11,area.accent)
      lantern(m,ax,y+h-len,az,.53,area.ink)
    }
  }else{
    band(m,x,y,z,r*1.26,r*.79,h*.76,7,teal,5)
    shell(m,x,y+.74*h,z,r,serial%2?1:-1,area.accent)
  }
  return true
}
function arch(m,b,z,i){
  const {x,id,ink,accent}=b,y=elevation(x,z)
  const r=13,shelf=6+i*.92
  for(const s of sides){
    const c=x+s*r
    if(id==='fen'){
      for(let j=0;j<3;j++){
        const end=[x+s*(5.6+j*2.4),y+shelf+4-j,z+1.9*j]
        line(m,[c,y-.28,z+2*j],end,.49,teal,4)
        line(m,end,[end[0],end[1]-2,end[2]],.075,accent)
        lantern(m,end[0],end[1]-2,end[2],.54+j*.16,j%2?ink:pale)
      }
    }else if(id==='opal'){
      for(let j=0;j<3;j++)crystal(m,c+s*j*1.9,y-.24,z+j,1.4,8+i*2+j*4,s*(3+j),j%2?ink:accent)
      for(let j=1;j<=6;j++){
        const u=(j+.75)/7,X=x+s*r*u,height=shelf+9*(1-u*u)
        line(m,[X,y+shelf-.6,z],[X,y+height,z],.05,j%2?ink:accent)
      }
      line(m,[c,y+shelf-.61,z],[x,y+shelf-.61,z],.3,slate,0)
    }else if(id==='kiln'){
      pipes(m,c+s*1.55,y-.7,z,9+i*3,3.54,ink,8+i)
      const peak=[x+s*3.58,y+shelf+7.82,z+.4]
      line(m,[c,y+shelf,z],peak,1.37,slate,4)
      line(m,[c,y+shelf-.62,z],peak,.18,ink)
      for(let j=0;j<4;j++)gem(m,c+s*(2.5+Math.cos(j*2.17)*3),y+9+3.46*j,z+j*1.7,.5+j*.13,1.61,accent)
    }else{
      shell(m,c,y-.33,z,8+i*1.3,s,ink)
      for(let j=0;j<3;j++){
        const X=x+s*(3+j*2.76)
        const mount=y+shelf+1.04*Math.sqrt(r*r-(X-x)**2)
        const lamp=y+shelf+6-j*1.6
        // End inside the cap and the rib; a single vertical ribbon was
        // edge-on along the avenue, making the lanterns appear detached.
        m.box(X,lamp+.92,z,.20,mount-lamp-.92,.20,accent,2)
        lantern(m,X,lamp,z,1.05,pearl)
      }
    }
    m.brush(c,z,8,12,id==='fen'||id==='kiln'?3:2,.93)
  }
  if(id!=='kiln')arc(m,x,y+shelf,z,r,.13,ink,0,0,pi,24,id==='opal'?.695:1.04)
  if(id==='fen')for(let j=-2;j<=2;j++){
    const u=x+j*2.33
    line(m,[u,y+shelf+12.9-j*j*.23,z],[u,y+shelf+2+Math.cos(j*pi),z],.052,ink)
    lantern(m,u,y+shelf+2+Math.cos(j*pi),z,.75,ink)
  }
  if(id==='kiln'){
    arc(m,x,y+shelf+6,z,4.7,.34,ink,0,0,tau,22)
    arc(m,x,y+shelf+6,z,5.55,.12,accent,.19,0,tau,20)
  }
  if(id==='pearl')m.box(x,y+shelf+2,z,.24,1.04*r-2,.24,accent,2)
  gem(m,x,y+shelf+.67,z,1.05,1.47,accent)
  m.glow(x,y+shelf+.67,z,ink,7.3)
  m.brush(x,z,10.5,4.6,id==='fen'||id==='kiln'?3:2,.89)
}

// Low, leaning basalt at the Cinder Spine's west shelf. This replaces one
// generated cluster's 19 quads; caps, seams and the ember reuse the same tile.
// Sink the roots into the local slope rather than placing a flat platform.
function cinderCut(m,x,z,ink){
  const blades=[[-.05,-4.25,4,3.8,1.53,0x443545],[-.65,0,5.25,4.2,3.12,0x342b3a],[.7,4.3,3.5,3.65,2.24,0x52404a]]
  for(let i=0;i<blades.length;i++){
    const [ox,oz,w,d,h,stone]=blades[i],X=x+ox,Z=z+oz
    const corners=[[-.50,-.49],[-.44,.50],[.48,.44],[.50,-.39]]
    const base=corners.map(([u,v])=>[X+w*u,elevation(X+w*u,Z+d*v)-.29,Z+d*v])
    const top=base.map(([a,b,c],j)=>[a-.26-.14*h+.09*j,b+h*(j===0?.81:j===1?1:j===2?.76:.64)+.25,c+.20-.077*j])
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      m.quad(base[j],base[k],top[k],top[j],stone,4)
    }
    m.quad(...top,stone,4)
    // Exposed dark fracture on the face visible from the trail. Keep the
    // two faces almost coincident, but avoid the shared depth plane.
    const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
    const at=(u,v)=>{
      const p=lerp(lerp(base[2],base[3],u),lerp(top[2],top[3],u),v)
      p[0]+=.025
      return p
    }
    const seam=(a,b,c,d)=>m.quad(at(a,b),at(c,d),at(c,d+.04),at(a,b+.04),ink,2)
    seam(.15,.20,.71,.46)
    if(i===1){
      seam(.71,.46,.88,.67)
      const p=at(.71,.47)
      m.glow(...p,ink,3.7)
    }
  }
}

export function paintBiome(m,c){
  for(const b of biomes){
    if(c.x===b.x+block/2)for(let i=0;i<3;i++){
      const z=b.z+(1-i)*block
      if(z===c.z)arch(m,b,z,i)
    }
    const weight=influence(c.x,c.z,b.x,b.z)
    if(!weight)continue
    for(let j=0;j<8;j++){
      const seed=c.seed*128+j*229
      const x=c.x+hash(seed)*86-43,z=c.z+hash(seed+19)*86-43
      if(street(x,z)<16||trailClear(x,z,6)||hash(seed+18)>weight||c.solids.some(v=>Math.abs(wrap(x-v.x))<v.w*.5+3&&Math.abs(z-v.z)<v.d*.5+3))continue
      const y=elevation(x,z),r=.95+hash(seed+337)*2.1
      if(b.id==='fen'){
        lily(m,x,y-.05,z,r,j,b.ink)
        lantern(m,x,y+6+hash(seed+31)*21,z,.79,b.accent)
        for(let i=0;i<3;i++)m.glow(x+hash(seed+i)*4,y+1.7+hash(seed-i)*4,z+i*2,b.accent,.7)
      }else if(b.id==='kiln'){
        if(c.x===-1020&&c.z===780&&j===3)cinderCut(m,x,z,b.ink)
        else{
          const H=6.7+hash(seed+13)*22
          for(let i=0;i<3;i++)gem(m,x+i*.9,y+H+i*.9*i,z+i*2,r*(.39+i*.18),r,cold[(j+i)%4])
          line(m,[x,y+.2,z],[x,y+H,z],.067,b.ink)
          m.glow(x,y+H,z,b.ink,5)
        }
      }else if(b.id==='opal'){
        for(let i=0;i<3;i++)crystal(m,x+.8*i,y-.42,z+i,r*.36,r*(1.6+hash(seed+i)*3.1),i-1,i?b.ink:b.accent)
      }else{
        shell(m,x,y-.2,z,r+.8,j%2?1:-1,b.accent,7)
        for(let i=0;i<5;i++)gem(m,x+Math.sin(i),y+3+i*1.58,z+i*.38,.241,.287,b.ink)
      }
      m.brush(x,z,r*2,r*2,b.id==='kiln'?3:b.id==='fen'?1:2,.69)
    }
  }
}
