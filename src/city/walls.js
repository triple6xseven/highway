import {undersideStrike} from '../physics/endwise.js'
import {hasDrive3Rules} from '../physics/version.js'
import {rollRadius2,tripContact} from '../physics/air-chassis.js'
import {orchidBoom,orchidContact} from './orchid-stems.js'
import {copperStemBoom,copperStemContact} from './copper-stems.js'
import {block,size,half,clamp,wrap} from './atlas.js'
import {chunks,solidsAt} from './blocks.js'
import {canopyBoom,canopyContact,canopyStemRadius} from './canopy-stems.js'
import {galleryLampBoom,galleryLampContact} from './gallery-lamps.js'
import {rockBoom,rockContact,rockProfile} from './rock-footprints.js'
import {mouthRailTopAt,mouthRailThickness} from './mouth-rails.js'

// The garage bodies extend up to 2.37 m from the axle midpoint
// and 1.13 m sideways at the mirrors. Round off the bumper corners.
const radius=.135
const shapes=[[2.38-radius,1.14-radius,1.35],[1.21-radius,.44-radius,1.51],
  [2.67-radius,.95-radius,2.24],[2.65-radius,1.76-radius,1.98]]
// Lyra spurs have a circular base even on a narrow, elliptical central rock.
const rockDepthBound=b=>b.area===6?Math.max(b.d*.66,.37*b.d+.275*b.w):b.d*.66
// A negative broad phase only. A clear subcell cannot meet any static wall
// at any height, body yaw or playable vehicle size. If even one wall could
// touch, keep the full original list/order: a correction at the first wall
// can move a car into another wall during this same tick.
const shift=4,cells=1<<shift,cellMask=cells-1,subcell=block/cells,tiles=size/block
const hull=radius+Math.max(...shapes.map(([length,width])=>Math.hypot(length,width)))+1e-6
const occupancy=[],empty=Object.freeze([])
function markWalls(tile){
  const rows=new Uint16Array(cells)
  for(const b of tile.nearby){
    const x=wrap(b.x-tile.x)+block*.5,z=wrap(b.z-tile.z)+block*.5
    const stem=b.kind==='canopy'?canopyStemRadius:(b.galleryLamp||b.orchidStem||b.copperStem)?b.w*.5:0
    const trim=b.kind==='tower'?.21:b.kind==='rib'?.14:0
    const w=hull+Math.max(stem,b.kind==='rock'?b.w*.66:b.w*.5+trim)
    const d=hull+Math.max(stem,b.kind==='rock'?rockDepthBound(b):b.d*.5+trim)
    const x0=Math.max(0,Math.floor((x-w)/subcell)),x1=Math.min(cells-1,Math.floor((x+w)/subcell))
    if(x1<x0)continue
    const mask=(0xffff<<x0)&(0xffff>>>(cellMask-x1))
    for(let i=Math.max(0,Math.floor((z-d)/subcell)),end=Math.min(cells-1,Math.floor((z+d)/subcell));i<=end;i++)rows[i]|=mask
  }
  return rows
}
export function bodyWallCandidates(x,z){
  const i=Math.floor((wrap(x)+half)/subcell),j=Math.floor((wrap(z)+half)/subcell)
  const id=(i>>shift)+(j>>shift)*tiles,tile=chunks[id]
  if(!tile.nearby.length)return empty
  const rows=occupancy[id]??=markWalls(tile)
  return rows[j&cellMask]&(1<<(i&cellMask))?tile.nearby:empty
}
const reach=(forward,right,length,width)=>radius+length*Math.abs(forward)+width*Math.abs(right)
const pressure=v=>v/Math.sqrt(v*v+.002)

const rounded={nx:0,nz:0,depth:0,arm:0},shapedHit={}
// The four SAT axes reject most pairs, but they overestimate the radius
// between two corners. Only when the rectangular cores are separated
// find their closest points. A vertex against each opposing box covers
// both vertex/edge and vertex/vertex contacts without sampling the sweep.
function roundedContact(x,z,hw,hd,s,c,length,width){
  let best=radius*radius,dx=0,dz=0,bx=0,bz=0
  for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
    // Car vertex to masonry; (x,z) is the car centre in wall coordinates.
    const u=x+i*length*s+j*width*c,v=z-i*length*c+j*width*s
    const a=clamp(u,-hw,hw),b=clamp(v,-hd,hd)
    const m=u-a,n=v-b,dist=m*m+n*n
    if(dist<best){best=dist;dx=m;dz=n;bx=a;bz=b}
    // Masonry vertex to car core, clipping in the car's local axes.
    const X=i*hw-x,Z=j*hd-z
    const along=s*X-c*Z,across=c*X+s*Z
    const f=clamp(along,-length,length)-along,r=clamp(across,-width,width)-across
    const d=f*f+r*r
    if(d<best){best=d;dx=s*f+c*r;dz=-c*f+s*r;bx=i*hw;bz=j*hd}
  }
  if(best===radius*radius)return false
  const gap=Math.sqrt(best)
  rounded.depth=radius-gap
  rounded.nx=gap>1e-7?dx/gap:0
  rounded.nz=gap>1e-7?dz/gap:0
  rounded.arm=(z-bz)*rounded.nx-(x-bx)*rounded.nz
  return true
}

// Normal points from masonry to body. The pressure centre moves from a
// full side to the arriving corner, limited by the actual width of a pier.
// Include angular velocity at that point, then remove tangential work.
function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){
  const p=game.player,d=p.dynamics
  p.x=wrap(p.x+nx*depth)
  p.z=wrap(p.z+nz*depth)
  const arm=clamp(width*pressure(right)*forward-length*pressure(forward)*right,low,high)
  const speed=-(p.mx*nx+p.mz*nz+arm*d.yawRate)
  if(speed<=0)return
  if(solid?.tapeBeachShelter)game.streets?.fractureShelter(solid,game.time,speed,p.mx,p.mz)
  const ratio=p.prototype?3/(width*width+length*length):game.setup.mass/game.setup.inertia
  const bounce=.035+.17*speed/(speed+8)
  // Where a low barrier catches a sill, its line of action misses the CG;
  // a tall, centred face doesn't get an invented rollover impulse. Use the
  // vertical overlap of the two collision hulls, not an impact animation.
  const rollable=!p.prototype&&hasDrive3Rules(game.surface?.version)&&Number.isFinite(top)
  const cg=rollable?game.setup.cgHeight:0
  const hitY=rollable?.5*(Math.max(.09,bottom-p.altitude)+Math.min(1.19,top-p.altitude)):0
  const heightArm=rollable?cg-hitY:0
  const rotMass=rollable&&(p.airborne||p.tumbleRoll||Math.abs(heightArm*right*speed)>1.9||p.tumblePitch!=null&&(p.tumblePitch||Math.abs(heightArm*forward*speed)>3.2))?heightArm*heightArm*(right*right/rollRadius2(game.setup)+
    forward*forward/(.17*game.setup.wheelbase**2+cg*cg)):0
  const push=(1+bounce)*speed/(1+arm*arm*ratio+rotMass)
  const lever=reach(forward,right,length,width)
  const spin=d.yawRate+push*arm*ratio
  const glide=p.mz*nx-p.mx*nz-lever*spin
  const drag=clamp(glide/(1+lever*lever*ratio),-push*.17,push*.17)
  p.mx+=nx*push+nz*drag
  p.mz+=nz*push-nx*drag
  d.yawRate=clamp(spin+lever*drag*ratio,-4.8,4.8)
  const across=push*right-drag*forward,along=push*forward+drag*right
  if(!rollable||!tripContact(p,game.setup,heightArm,across,along)){
    p.rollRate=clamp(p.rollRate-across*.059,-1.28,1.28)
    p.pitchRate=clamp(p.pitchRate+along*.045,-.95,.95)
  }
  if(Math.abs(glide)>8&&push>.012)p.scrape=.08
  if((speed>2.6&&p.invulnerable<=0)||p.scrape>0){
    p.hitArm=clamp(arm*right-lever*forward,-2.25,2.25)
    p.hitSide=Math.abs(right)>.01?-Math.sign(right):0
  }
  if(speed>2.6&&p.invulnerable<=0){
    p.impactSpeed=speed
    p.impact=clamp(speed/17,.22,1)
    p.invulnerable=.42
    p.hits++
    game.hits++
    game.bump=p.s
  }
}

// One ray against the nearby solids replaces sampling the boom every
// 42 cm. At most 4 m on either side of the midpoint, inside the 5 m
// overlap of the spatial index. Include the near plane and facade trim.
export function boomLength(p,sn,cs,y,rise,length,shelters){
  const obstacles=solidsAt(p.x-sn*length*.5,p.z+cs*length*.5)
  const ix=Math.abs(sn)<1e-8?1e9:-1/sn
  const iz=Math.abs(cs)<1e-8?1e9:1/cs
  const iy=Math.abs(rise)<1e-8?1e9:length/rise
  let allowed=length
  for(let i=0;i<obstacles.length;i++){
    const b=obstacles[i]
    if(b.tapeBeachShelter&&shelters?.[b.shelterId])continue
    const pad=b.kind==='tower'?.65:.37
    const x=wrap(b.x-p.x)
    let z
    if(b.copperStem){
      const r=b.w*.5+pad+allowed
      if(Math.abs(x)<r&&Math.abs(z=wrap(b.z-p.z))<r)
        allowed=copperStemBoom(b,-x,y,-z,-sn,length>0?rise/length:0,cs,allowed,pad)
      continue
    }
    if(b.kind==='canopy'||b.galleryLamp||b.orchidStem){
      const canopy=b.kind==='canopy',r=(canopy?canopyStemRadius:b.w*.5)+pad+allowed
      if(Math.abs(x)<r&&Math.abs(z=wrap(b.z-p.z))<r)
        allowed=(canopy?canopyBoom:b.orchidStem?orchidBoom:galleryLampBoom)(b,-x,y,-z,-sn,length>0?rise/length:0,cs,allowed,pad)
      continue
    }
    if(b.kind==='rock'){
      if(Math.abs(x)>b.w*.66+pad+allowed)continue
      z=wrap(b.z-p.z)
      if(Math.abs(z)>rockDepthBound(b)+pad+allowed)continue
      const profile=rockProfile(b)
      if(profile){
        allowed=rockBoom(profile,b,-x,y,-z,-sn,length>0?rise/length:0,cs,allowed,pad)
        continue
      }
    }
    const w=.5*b.w+pad
    if(Math.abs(x)>w+allowed)continue
    z??=wrap(b.z-p.z)
    const d=.5*b.d+pad
    if(Math.abs(z)>d+allowed)continue
    let X=x,Z=z,W=w,D=d,I=ix,J=iz
    const rail=b.mouthRail
    if(rail){
      X=x*rail.c-z*rail.s;Z=x*rail.s+z*rail.c
      const dx=-sn*rail.c-cs*rail.s,dz=-sn*rail.s+cs*rail.c
      I=Math.abs(dx)<1e-8?1e9:1/dx;J=Math.abs(dz)<1e-8?1e9:1/dz
      W=rail.hw+pad;D=rail.hd+pad
    }
    const x0=(X-W)*I,x1=(X+W)*I,z0=(Z-D)*J,z1=(Z+D)*J
    const y0=(b.y-y-.28)*iy,y1=(b.top-y+.28)*iy
    const first=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1))
    const last=Math.min(allowed,Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1))
    if(first<last)allowed=first
  }
  return allowed
}

// Test the two wall and two vehicle axes. A mouth rail projects just
// that one contact into the visible face's coordinate frame.
export function walls(game,previousY,nearby=bodyWallCandidates(game.player.x,game.player.z)){
  if(!nearby.length)return
  const p=game.player,sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth)
  const ac=Math.abs(cs),as=Math.abs(sn)
  const shape=shapes[p.prototype||0]
  const length=shape[0],width=shape[1],height=shape[2]
  const ex=reach(sn,cs,length,width),ez=reach(cs,sn,length,width),shelters=game.streets?.shelters
  for(let i=0;i<nearby.length;i++){
    const b=nearby[i]
    if(p.altitude+height<=b.y||b.tapeBeachShelter&&shelters?.[b.shelterId])continue
    if(p.altitude>=b.top-(b.kind==='deck'?.55:.035)&&
      !(b.kind==='rock'&&b.area===6&&p.altitude<b.top+.07*b.h&&rockProfile(b)?.spurs))continue
    if(b.copperStem){
      const x=wrap(p.x-b.x),z=wrap(p.z-b.z),r=b.w*.5
      if(Math.abs(x)<r+ex&&Math.abs(z)<r+ez&&
        copperStemContact(shapedHit,b,p.altitude,height,x,z,sn,cs,length,width,radius)){
        const {nx,nz,depth}=shapedHit,arm=Math.hypot(length,width)
        strike(game,nx,nz,depth,sn*nx-cs*nz,cs*nx+sn*nz,-arm,arm,length,width)
      }
      continue
    }
    if(b.kind==='canopy'||b.galleryLamp||b.orchidStem){
      const canopy=b.kind==='canopy',r=canopy?canopyStemRadius:b.w*.5
      const x=wrap(p.x-b.x),z=wrap(p.z-b.z)
      if(Math.abs(x)<r+ex&&Math.abs(z)<r+ez&&
        (canopy?canopyContact:b.orchidStem?orchidContact:galleryLampContact)(shapedHit,b,p.altitude,x,z,sn,cs,length,width,radius)){
        const {nx,nz,depth}=shapedHit,arm=Math.hypot(length,width)
        strike(game,nx,nz,depth,sn*nx-cs*nz,cs*nx+sn*nz,-arm,arm,length,width)
      }
      continue
    }
    if(b.kind==='rock'){
      const x=wrap(p.x-b.x),z=wrap(p.z-b.z)
      if(Math.abs(x)>b.w*.66+ex||Math.abs(z)>rockDepthBound(b)+ez)continue
      const profile=rockProfile(b)
      if(profile){
        if(rockContact(shapedHit,profile,b,p.altitude,x,z,sn,cs,length,width,radius)){
          const {nx,nz,depth}=shapedHit,arm=Math.hypot(length,width)
          strike(game,nx,nz,depth,sn*nx-cs*nz,cs*nx+sn*nz,-arm,arm,length,width)
        }
        continue
      }
    }
    const trim=b.kind==='tower'?.21:b.kind==='rib'?.14:0
    let x=wrap(p.x-b.x),hw=b.w*.5+trim
    let dx=hw+ex-Math.abs(x)
    if(dx<=0)continue
    let z=wrap(p.z-b.z),hd=b.d*.5+trim
    let dz=hd+ez-Math.abs(z)
    if(dz<=0)continue
    let s=sn,c=cs,absS=as,absC=ac
    const rail=b.mouthRail
    if(rail){
      const vx=x*rail.c-z*rail.s
      z=x*rail.s+z*rail.c;x=vx
      s=sn*rail.c+cs*rail.s;c=cs*rail.c-sn*rail.s
      absS=Math.abs(s);absC=Math.abs(c)
      hw=rail.hw;hd=rail.hd
      dx=hw+reach(s,c,length,width)-Math.abs(x);dz=hd+reach(c,s,length,width)-Math.abs(z)
      if(dx<=0||dz<=0)continue
    }
    const u=x*s-z*c,v=x*c+z*s
    const du=length+radius+absS*hw+absC*hd-Math.abs(u)
    const dv=width+radius+absC*hw+absS*hd-Math.abs(v)
    if(du<=0||dv<=0)continue
    const depth=Math.min(dx,dz,du,dv),shallow=depth<radius
    if(shallow&&!roundedContact(x,z,hw,hd,s,c,length,width))continue
    const top=rail?mouthRailTopAt(b,p.x,p.z):b.top
    const bottom=rail?top-mouthRailThickness:b.y
    if(rail&&(p.altitude>=top-.035||p.altitude+height<=bottom))continue
    if(previousY+height<=bottom&&p.airV>0){
      p.altitude=bottom-height-.01
      if(p.tumblePitch!=null&&p.dynamics.endRate!=null&&!p.prototype){
        const span=hw*absS+hd*absC
        const lever=.5*(Math.max(-length,-u-span)+Math.min(length,-u+span))
        undersideStrike(p,game.setup,lever)
      }else{
        p.airV=-p.airV*.32
        p.pitchRate-=.36
      }
      continue
    }
    let nx,nz
    if(depth===dx){nx=Math.sign(x)||1;nz=0}
    else if(depth===dz){nx=0;nz=Math.sign(z)||1}
    else if(depth===du){nx=s*Math.sign(u);nz=-c*Math.sign(u)}
    else{nx=c*Math.sign(v);nz=s*Math.sign(v)}
    // On a face, retain the original pressure-centre and impact behavior.
    // Where two corners really touch, use the normal of the rounded edge.
    if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){
      nx=rounded.nx;nz=rounded.nz
      strike(game,rail?nx*rail.c+nz*rail.s:nx,rail?nz*rail.c-nx*rail.s:nz,
        rounded.depth,s*nx-c*nz,c*nx+s*nz,rounded.arm,rounded.arm,length,width,b,bottom,top)
      continue
    }
    const centre=z*nx-x*nz
    const span=hw*Math.abs(nz)+hd*Math.abs(nx)
    const corner=depth<Math.min(dx,dz)
    const pin=centre+hw*Math.sign(nx)*nz-hd*Math.sign(nz)*nx
    strike(game,rail?nx*rail.c+nz*rail.s:nx,rail?nz*rail.c-nx*rail.s:nz,
      depth,s*nx-c*nz,c*nx+s*nz,corner?pin:centre-span,corner?pin:centre+span,length,width,b,bottom,top)
  }
}
