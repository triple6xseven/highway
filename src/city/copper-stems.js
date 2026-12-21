import {elevation,clamp} from './atlas.js'
import {columnShape,inColumn,columnBoom} from './column-profile.js'

// Just the first painted four-sided limb, from its foot to the fork.
// The asymmetric crowns, thin branches, terraces and leaves are never walls.
const square=columnShape(4)
function squareSpan(points,nx,nz){
  return Math.max(Math.abs(nx*points[0][0]+nz*points[0][1]),Math.abs(nx*points[1][0]+nz*points[1][1]))
}
function stem(a,b,base,tip,turn){
  const co=Math.cos(turn),si=Math.sin(turn)
  const rotate=([x,z])=>[x*co-z*si,x*si+z*co]
  const points=square.points.map(rotate),faces=square.faces.map(rotate)
  const dx=b[0]-a[0],dz=b[2]-a[2],h=b[1]-a[1]
  const axis=(nx,nz)=>[nx,nz,dx*nx+dz*nz,squareSpan(points,nx,nz)]
  // Horizontal projection of any clipped height interval is the convex
  // hull of its two rings: its edges are ring edges or matching corners.
  const axes=faces.slice(0,2).map(([nx,nz])=>axis(nx,nz))
  for(const [u,v] of points){
    const U=dx+(tip-base)*u,V=dz+(tip-base)*v,n=Math.hypot(U,V)
    if(n>1e-8)axes.push(axis(-V/n,U/n))
  }
  return {a,b,base,tip,turn,dx,dz,h,axes,shape:{...square,points,faces}}
}
function mature(cx,cz){
  const side=cx===780?1:-1,north=cz===180
  const x=840-side*(north?36:37),z=cz+(north?0:1),y=elevation(x,z)
  const h=north?14.1:12.4,turn=north?side*.31:side*.8
  const lower=stem([x,y-.35,z],[x-side*.52,y+.52*h,z+.24],.84,.48,turn)
  return {x,y,z,side,h,turn,muted:!north,lower}
}
export const copperTrees=[mature(780,180),mature(900,180),mature(780,300),mature(900,300)]
const y=elevation(874,272.5)
export const copperSapling=stem([874,y-.22,272.5],[874+.29,y+2.89,272.5-.14],.41,.26,.45)
export const copperStemSolids=[...copperTrees.map(t=>t.lower),copperSapling].map(copperStem=>{
  const {a:[x,y,z],base,tip,dx,dz,h}=copperStem
  const r=Math.max(base,Math.hypot(dx,dz)+tip)
  return {kind:'sceneProp',x,y,z,w:2*r,d:2*r,h,copperStem}
})

export function inCopperStem(b,x,y,z,margin){
  const k=b.copperStem,t=(y-b.y)/k.h
  return inColumn(k.shape,k.h,k.base,k.tip,x-t*k.dx,y-b.y,z-t*k.dz,margin)
}
export function copperStemBoom(b,x,y,z,dx,dy,dz,limit,pad){
  const k=b.copperStem,t=(y-b.y)/k.h,rate=dy/k.h
  return columnBoom(k.shape,k.h,k.base,k.tip,x-t*k.dx,y-b.y,z-t*k.dz,dx-rate*k.dx,dy,dz-rate*k.dz,limit,pad)
}
function project(out,nx,nz,tilt,span,t0,t1,r0,r1,x,z,s,c,length,width,radius){
  const p=x*nx+z*nz,extent=length*Math.abs(s*nx-c*nz)+width*Math.abs(c*nx+s*nz)+radius
  const hi=Math.max(t0*tilt+r0*span,t1*tilt+r1*span)+extent-p
  const lo=p+extent-Math.min(t0*tilt-r0*span,t1*tilt-r1*span)
  if(hi<=0||lo<=0)return false
  if(hi<out.depth){out.depth=hi;out.nx=nx;out.nz=nz}
  if(lo<out.depth){out.depth=lo;out.nx=-nx;out.nz=-nz}
  return true
}
export function copperStemContact(out,b,bottom,height,x,z,s,c,length,width,radius){
  const k=b.copperStem,t0=clamp((bottom-b.y)/k.h,0,1),t1=clamp((bottom+height-b.y)/k.h,0,1)
  const r0=k.base+(k.tip-k.base)*t0,r1=k.base+(k.tip-k.base)*t1
  out.depth=Infinity
  for(const a of k.axes)if(!project(out,a[0],a[1],a[2],a[3],t0,t1,r0,r1,x,z,s,c,length,width,radius))return false
  const p=k.shape.points
  if(!project(out,s,-c,k.dx*s-k.dz*c,squareSpan(p,s,-c),t0,t1,r0,r1,x,z,s,c,length,width,radius)||
    !project(out,c,s,k.dx*c+k.dz*s,squareSpan(p,c,s),t0,t1,r0,r1,x,z,s,c,length,width,radius))return false
  if(out.depth>=radius)return true
  // Only for separated polygon cores: at a corner the closest pair can
  // be two vertices instead of an edge. Their own axis tests the rounded
  // bumper circle; shifted edge planes alone overfill the vertex corner.
  for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
    const u=x+i*length*s+j*width*c,v=z-i*length*c+j*width*s
    for(let ring=0;ring<2;ring++){
      const t=ring?t1:t0,r=ring?r1:r0
      for(const pt of p){
        let X=u-k.dx*t-pt[0]*r,Z=v-k.dz*t-pt[1]*r
        if(i*(X*s-Z*c)>0||j*(X*c+Z*s)>0)continue
        const norm=Math.hypot(X,Z)
        if(norm<1e-8)continue
        X/=norm;Z/=norm
        if(!project(out,X,Z,k.dx*X+k.dz*Z,squareSpan(p,X,Z),t0,t1,r0,r1,x,z,s,c,length,width,radius))return false
      }
    }
  }
  return true
}
