import raw from './bassline-highway-assets.json' with {type:'json'}

// One geometry atlas for the entire broadcast districts. Blender bakes
// centimetre XYZ and palette indices; the existing chunk owns actual
// vertex buffers and culling. Decode only a requested model, exactly once.
const decoded=new Map()
function words(encoded,signed){
  const bytes=atob(encoded),out=new (signed?Int16Array:Uint16Array)(bytes.length>>1)
  for(let i=0;i<out.length;i++)out[i]=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8)
  return out
}
// Signed per-component deltas preserve the author's exact centimetre mesh
// and discrete face finishes without a duplicate copy of the core. Decode
// directly into final typed arrays (no temporary arrays per triangle).
function deltas(encoded,length,signed,stride){
  const bytes=atob(encoded),out=new (signed?Int16Array:Uint16Array)(length)
  for(let i=0,at=0;i<length;i++){
    let word=0,shift=0,b
    do{b=bytes.charCodeAt(at++);word|=(b&127)<<shift;shift+=7}while(b&128)
    out[i]=(i<stride?0:out[i-stride])+((word>>>1)^-(word&1))
  }
  return out
}
export const basslineAssetBounds=Object.freeze(Object.fromEntries(
  Object.entries(raw).filter(([name])=>!name.endsWith('-lod')).map(([name,a])=>[name,Object.freeze(a.bounds.map(range=>range[1]-range[0]))])))
// Semantic lighting registration from the exact authored finish and the
// physical module. Low, middle and upper concentric rotors retain their own bins;
// windows are arranged by storey and façade, not random flashing pixels.
const emissive=new Set([0x47f3ff,0xff4cbd,0xffa45d,0xffecdf,0xad6dff])
const chrome=new Set([0xa2a6bd,0xd5c4d9,0x6f578e,0x56408e,0xb35755,0xf3b786,0x995c4d,0xb8dedb])
// The new transducer contacts are authored per physical part in Blender:
// copper bass coils, turquoise reed plates, champagne optical filaments.
// A struck rim should not light the wall equally, or respond to the wrong end
// of the spectrum. Assignment is fixed to material and local manufactured bay.
const copperCoil=0xff765d,reed=0x61efd3,filament=0xfcecaa
export function basslineAssetSignal(kind,x,y,color){
  if(color===copperCoil)return 240+(Math.floor(Math.abs(x)*.63+y*.16)%4)
  if(color===reed)return 244+(Math.floor(Math.abs(x)*.55+y*.43)%6)
  if(color===filament)return 250+(Math.floor(Math.abs(x)*.77+y*.32)%6)
  let bin
  if(kind==='stack')bin=(y<6.88?0:y<12.1?6:11)+(x<0?1:3)
  else if(kind==='studio')bin=y<6?Math.floor(Math.abs(x)*.61)%4:4+Math.floor(y*.61+Math.abs(x)*.39)%12
  else if(kind==='cassette')bin=Math.max(0,Math.min(15,Math.floor((x+13.5)*16/27)))
  else if(kind==='pylon')bin=Math.min(15,Math.floor(y*.91))
  else if(kind==='skyline')bin=4+Math.floor(Math.abs(x*.51+y*.7))%12
  else bin=Math.min(15,Math.floor(Math.abs(x+6)*1.25))
  // Deliberate, restrained whole-building pulse, stronger on light
  // strips, vinyl grooves and machined chrome than on wall backing.
  const strength=emissive.has(color)?15:chrome.has(color)?6:color===0x24478c?8:4
  return bin+strength*16
}
export function stampBasslineAsset(kind,{v,tri,glow,tag},{x=0,y=0,z=0,scale=1,yaw=0,width=1,grade=0,lod='close'}={}){
  const module=kind
  kind=lod==='far'?kind+'-lod':kind
  if(!Object.hasOwn(raw,kind))throw new Error('Unknown Bassline architecture: '+kind)
  const s=scale*.01,C=Math.cos(yaw),S=Math.sin(yaw)
  const append=(key,src)=>{
    let a=decoded.get(key)
    if(!a)decoded.set(key,a=src.codec===1
      ?{points:deltas(src.v,src.nv,true,4),indices:deltas(src.i,src.ni,false,1),tones:src.tones}
      :{points:words(src.v,true),indices:words(src.i,false),tones:src.tones})
    const p=a.points,ids=new Uint32Array(p.length/4)
    for(let i=0,j=0;i<p.length;i+=4,j++){
      const X=x+s*(C*p[i]+S*p[i+2]),Z=z+s*(C*p[i+2]-S*p[i])
      const [color,tone]=a.tones[p[i+3]]
      ids[j]=v(X/width,y+s*p[i+1]-grade*Z,Z,color,tone/12)
      if(tag)tag(ids[j],basslineAssetSignal(module,p[i]*.01,p[i+1]*.01,color))
    }
    for(let i=0;i<a.indices.length;i+=3)tri(ids[a.indices[i]],ids[a.indices[i+1]],ids[a.indices[i+2]])
  }
  const src=raw[kind]
  append(kind,src)
  // Emit the base only once. The extra folded metal, glasswork and iris leaves
  // are for named listening locations, never the repeated distant silhouettes.
  if(lod==='hero')append(module+'-hero',src.detail)
  if(glow)for(const [A,B,D,color,r] of src.lights){
    const X=x+scale*(C*A+S*D),Z=z+scale*(C*D-S*A)
    glow(X/width,y+scale*B-grade*Z,Z,color,scale*r)
  }
}
