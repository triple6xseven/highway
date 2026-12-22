// Optional optical extension of HWG1. Header bytes 26..31 were emitted as
// zero; only films with a measured full-body tumble carry this exact tag.
// Distances, speeds, winner metadata, cuts, duration and stride never change.
// Legacy viewers read a smooth, bounded projection of each physical angle.
const unit=Math.PI/32767,tag=0x41585331,signature=0x4654 // AXS1FT
const half=Math.PI*.5,tau=Math.PI*2
const foldScale=55/(half-.75)
export const taggedAttitude=v=>v.getUint32(26)===tag&&v.getUint16(30)===signature

// Preserve old 1/96 rad units for small visual angles. The remaining bins
// reach ±π/2 without saturation. Reflect each second quadrant; neighbours
// just before/after ±π now look nearly level to a legacy viewer instead
// of jumping directly from +127 to −127.
function folded(view,offset,total){
  const a=Math.atan2(Math.sin(total),Math.cos(total)),inv=Math.abs(a)>half
  const b=inv?Math.sign(a)*Math.PI-a:a,x=Math.abs(b)
  view.setInt8(offset,Math.sign(b)*Math.round(x<=.75?x*96:72+(x-.75)*foldScale))
  return inv?3:1
}
export function writeAttitude(v,i,p,basePitch,baseRoll){
  // Zero/absent fields are the common, byte-identical HWG1 writer path.
  const roll=p.tumbleRoll,pitch=p.tumblePitch
  const r=roll&&Number.isFinite(roll)?folded(v,i+13,roll+baseRoll):0
  const e=pitch&&Number.isFinite(pitch)?folded(v,i+12,pitch+basePitch):0
  return r|(e<<2)
}
export function markAttitude(bytes,flags,n,start=0,last=null){
  if(!flags&&!last)return bytes
  const capacity=flags?.length??0,stored=last===null?n:n-1
  let any=!!last
  if(flags&&!any)for(let i=0,k=start;i<stored;i++){
    if(flags[k]){any=true;break}
    if(++k===capacity)k=0
  }
  if(!any)return bytes
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  v.setUint32(26,tag);v.setUint16(30,signature)
  for(let i=0,k=start;i<n;i++){
    const at=32+i*16+8
    // Yaw stays in the same signed interval; 12 bits retain a resolution
    // of 0.088 degrees. Only visual yaw gives up precision on stunt films.
    const bucket=Math.max(-2048,Math.min(2047,Math.round(v.getInt16(at)/16)))
    const bits=i===stored?last:flags?.[k]??0
    v.setInt16(at,bucket*16+bits)
    if(++k===capacity)k=0
  }
  return bytes
}
export const taggedYaw=(v,i)=>(v.getInt16(i+8)&~15)*unit
function unfold(code,inverted){
  const n=Math.abs(code)
  const v=Math.sign(code)*(n<=72?n/96:.75+(n-72)/foldScale)
  return inverted?(v<0?-Math.PI:Math.PI)-v:v
}
const short=a=>a>Math.PI?a-tau:a< -Math.PI?a+tau:a
function axis(v,a,b,t,offset,fa,fb,out,base,extra){
  const u=v.getInt8(a+offset),w=v.getInt8(b+offset)
  if(!fa&&!fb){
    out[base]=(u*(1-t)+w*t)/96
    out[extra]=0
    return
  }
  // Old base-only tilt and measured chassis rotation are separate render
  // transforms. Blend their contributions at the start/end of an episode,
  // but preserve and interpolate the combined orientation on a circle.
  const x=fa?unfold(u,fa===3):u/96,y=fb?unfold(w,fb===3):w/96
  out[base]=((fa?0:u)*(1-t)+(fb?0:w)*t)/96
  out[extra]=short(x+short(y-x)*t-out[base])
}
export function readAttitude(v,a,b,t,out){
  const fa=v.getUint8(a+9)&15,fb=v.getUint8(b+9)&15
  axis(v,a,b,t,12,fa>>2,fb>>2,out,'airPitch','tumblePitch')
  axis(v,a,b,t,13,fa&3,fb&3,out,'roll','tumbleRoll')
}
