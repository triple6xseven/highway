import raw from './eclipse-cathedral-gothic.json' with {type:'json'}

// One geometry atlas for the entire Gothic domestic district. Blender bakes
// centimetre XYZ and palette indices; the existing chunk owns actual
// vertex buffers and culling. Decode only a requested model, exactly once.
const decoded=new Map()
function words(encoded,signed){
  const bytes=atob(encoded),out=new (signed?Int16Array:Uint16Array)(bytes.length>>1)
  for(let i=0;i<out.length;i++)out[i]=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8)
  return out
}
export const eclipseGothicBounds=Object.freeze(Object.fromEntries(
  Object.entries(raw).filter(([name])=>!name.endsWith('-lod')).map(([name,a])=>[name,Object.freeze(a.bounds.map(range=>range[1]-range[0]))])))
export function stampEclipseGothic(kind,{v,tri,glow},{x=0,y=0,z=0,scale=1,yaw=0,width=1,grade=0,lod='close'}={}){
  kind=lod==='far'&&kind!=='lantern'?kind+'-lod':kind
  if(!Object.hasOwn(raw,kind))throw new Error('Unknown Eclipse Gothic architecture: '+kind)
  let a=decoded.get(kind)
  if(!a){
    const src=raw[kind]
    decoded.set(kind,a={points:words(src.v,true),indices:words(src.i,false),tones:src.tones,lights:src.lights})
  }
  const p=a.points,s=scale*.01,C=Math.cos(yaw),S=Math.sin(yaw),ids=new Uint32Array(p.length/4)
  for(let i=0,j=0;i<p.length;i+=4,j++){
    const X=x+s*(C*p[i]+S*p[i+2]),Z=z+s*(C*p[i+2]-S*p[i])
    const [color,tone]=a.tones[p[i+3]]
    ids[j]=v(X/width,y+s*p[i+1]-grade*Z,Z,color,tone/12)
  }
  for(let i=0;i<a.indices.length;i+=3)tri(ids[a.indices[i]],ids[a.indices[i+1]],ids[a.indices[i+2]])
  if(glow)for(const [A,B,D,color,r] of a.lights){
    const X=x+scale*(C*A+S*D),Z=z+scale*(C*D-S*A)
    glow(X/width,y+scale*B-grade*Z,Z,color,scale*r)
  }
}
