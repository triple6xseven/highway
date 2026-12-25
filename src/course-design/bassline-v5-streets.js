import atlas from './bassline-v5-streets.json' with {type:'json'}

// Independent authored facilities, not three new scene objects per tile.
// Only an encounter referenced by a live route slot incurs decoding. The
// active opaque tile owns indices, buffer lifetime and visibility already.
const geometry=new Map()
function read(text,signed){
  const byte=atob(text),out=new (signed?Int16Array:Uint16Array)(byte.length/2)
  for(let i=0;i<out.length;i++)out[i]=byte.charCodeAt(2*i)|byte.charCodeAt(2*i+1)<<8
  return out
}
export function stampListeningCourt(kind,side,half,p,tri,tag){
  let g=geometry.get(kind)
  if(!g){
    const src=atlas.models[kind]
    if(!src)throw new RangeError('Unknown Bassline listening court: '+kind)
    g=[read(src.v,true),read(src.i,false)]
    geometry.set(kind,g)
  }
  const [v,idx]=g, ids=new Uint32Array(v.length/4)
  for(let i=0,j=0;i<v.length;i+=4,j++){
    const finish=v[i+3],tone=finish&15
    const id=p(side*(half+6.65+.01*v[i]),.01*v[i+1],.01*v[i+2],atlas.palette[tone])
    ids[j]=id;tag?.(id,finish>>4)
  }
  for(let i=0;i<idx.length;i+=3)tri(ids[idx[i]],ids[idx[i+1]],ids[idx[i+2]])
}
