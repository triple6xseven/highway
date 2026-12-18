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
  function brush(x,z,w,d,k,amount,falloff=1){
    const u=pitch*(x+half)-.5,v=pitch*(z+half)-.5
    const width=Math.max(1,w*pitch),height=Math.max(1,d*pitch)
    const start=Math.floor(u-width),end=Math.ceil(u+width)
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
  let batches=0
  for(const b of obstacles){
    if(++batches%16===0)yield
    const {x,z,w,d,h,kind}=b
    if(kind==='crown'||kind==='rib'||kind==='keep'&&b.y>0)continue
    const radius=Math.min(.81*h,27)
    for(let i=0;i<5;i++){
      const f=i*.23
      brush(x+radius*f*.45,z+radius*f,w*.5+2+4*f,d*.5+2+4*f,0,.92-.58*f,4)
    }
    const sign=kind==='spire'||kind==='tower'
    if(sign)for(const side of [-1,1]){
      brush(x,z+side*d*.53,w*.67,8,kind==='spire'||b.serial%2?1:2,.62,2)
    }
  }
  texture.needsUpdate=true
  return brush
}
