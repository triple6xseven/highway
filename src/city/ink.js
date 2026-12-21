import * as T from 'three'
import {size,half} from './atlas.js'
import {obstacles} from './blocks.js'

// Red stores soft occlusion, green and blue store the two reflected lamps.
// Brush coordinates repeat at the same seam as the street tiles. The entire
// map needs one texture sample per ground pixel and no live shadow cameras.
export function* bakeStreetLight(uniforms){
  const n=1024,mask=n-1,pitch=n/size
  const pixels=new Uint8Array(n*n*4)
  const texture=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.wrapT=texture.wrapS=T.RepeatWrapping
  uniforms.cityInk={value:texture}
  let stampRow=new Uint8Array(64)
  function squareStrength(offset,scale,falloff){
    const a=(1-Math.abs(offset))*falloff
    return a<=0?0:Math.min(255,Math.round(scale*Math.min(1,a)))
  }
  function brush(x,z,w,d,k,amount,falloff=1){
    const u=pitch*(x+half)-.5,v=pitch*(z+half)-.5
    const width=Math.max(1,w*pitch),height=Math.max(1,d*pitch)
    const start=Math.floor(u-width),end=Math.ceil(u+width)
    const scale=255*amount
    if(falloff!==1&&falloff>0&&scale>=0&&Number.isFinite(falloff)&&Number.isFinite(scale)){
      // A square brush is governed by its larger axis distance, so its
      // rounded strength is the smaller of the two rounded axis strengths.
      // Compute columns once and reuse them for every row of this stamp.
      if(end-start+1>stampRow.length)stampRow=new Uint8Array(end-start+1)
      for(let j=start;j<=end;j++)stampRow[j-start]=squareStrength((u-j)/width,scale,falloff)
      for(let i=Math.floor(v-height);i<=v+height;i++){
        const strength=squareStrength((v-i)/height,scale,falloff)
        if(!strength)continue
        const row=(i&mask)*n
        for(let j=start;j<=end;j++){
          const index=((row+(j&mask))<<2)+k,val=Math.min(strength,stampRow[j-start])
          if(val>pixels[index])pixels[index]=val
        }
      }
      return
    }
    for(let i=Math.floor(v-height);i<=v+height;i++){
      const dz=(v-i)/height,row=(i&mask)*n
      for(let j=start;j<=end;j++){
        const dx=(u-j)/width
        const a=falloff===1?1-dx*dx-dz*dz:(1-Math.max(Math.abs(dx),Math.abs(dz)))*falloff
        if(a<=0)continue
        const index=((row+(j&mask))<<2)+k
        const val=Math.min(255,Math.round(255*amount*Math.min(1,a)))
        if(val>pixels[index])pixels[index]=val
      }
    }
  }
  function towerOcclusion(x,z,w,d,height){
    const u=pitch*(x+half)-.5,v=pitch*(z+half)-.5
    const a=w*pitch*.5,b=d*pitch*.5
    // Sweep the actual box footprint along the existing bake direction. A
    // single continuous cast avoids the overlapping lobes of the old stamps.
    const sx=.41036,sz=.91192,len=Math.min(36,.57*height)*pitch
    const east=len*sx,south=len*sz,side=a*sz+b*sx
    const fringe=4.5*pitch,invFringe=1/fringe,invEast=1/east,invSouth=1/south
    const x0=Math.floor(u-a-fringe),x1=Math.ceil(u+a+east+fringe)
    for(let i=Math.floor(v-b-fringe);i<=v+b+south+fringe;i++){
      const dz=i-v,row=(i&mask)*n,zEdge=Math.abs(dz)-b
      const zHull=Math.max(-b-dz,dz-b-south),zTail=Math.max(0,(dz-b)*invSouth)
      for(let j=x0;j<=x1;j++){
        const index=(row+(j&mask))<<2
        const dx=j-u,base=Math.max(Math.abs(dx)-a,zEdge)
        if(base<=0){pixels[index]=Math.max(250,pixels[index]);continue}
        const hull=Math.max(-a-dx,dx-a-east,zHull,Math.abs(dx*sz-dz*sx)-side)
        if(base>=fringe&&hull>=2.8*pitch)continue
        const tail=Math.min(1,Math.max(zTail,(dx-a)*invEast))
        const penumbra=pitch*(2.5+3.1*tail)
        const cast=Math.min(1,Math.max(0,.5-hull/penumbra))*(.85-.56*tail)
        const contact=.98*Math.max(0,1-base*invFringe)
        const value=Math.round(255*Math.max(contact,cast))
        if(value>pixels[index])pixels[index]=value
      }
    }
  }
  let batches=0
  for(const b of obstacles){
    if(b.kind==='sceneProp')continue
    if(++batches%16===0)yield
    const {x,z,w,d,h,kind}=b
    if(kind==='crown'||kind==='rib'||kind==='keep'&&b.y>0)continue
    if(kind==='tower')towerOcclusion(x,z,w,d,Math.max(1,h-6))
    else{
      const radius=Math.min(.81*h,27)
      for(let i=0;i<5;i++){
        const f=i*.23
        brush(x+radius*f*.45,z+radius*f,w*.5+2+4*f,d*.5+2+4*f,0,.92-.58*f,4)
      }
    }
    const sign=kind==='spire'||kind==='tower'
    if(sign)for(const side of [-1,1]){
      brush(x,z+side*d*.53,w*.67,8,kind==='spire'||b.serial%2?1:2,.62,2)
    }
  }
  texture.needsUpdate=true
  return brush
}
