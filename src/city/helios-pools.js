import {elevation,wrap} from './atlas.js'

// The two smaller courts used to paint a fountain on the Pulse avenue and
// across the z=-120 cross street. Set them in clear pedestrian pockets
// before adding contact. The other three previously floated or disappeared
// into the hillside; all five now sit on level ground in their own tiles.
const box=(x,y,z,w,h,d)=>Object.freeze({x,y,z,w,h,d,kind:'sceneProp',heliosPost:true})
export const heliosPools=Object.freeze([[-52,76,12],[46,75,11],[46,-76,10],[-56,-94,9],[202,63,8]].map(([x,z,r])=>{
  const y=elevation(x,z),mast=box(x,y+.24,z,.79,4.3,.79)
  const lamps=Object.freeze(Array.from({length:4},(_,j)=>{
    const a=j*3*(Math.PI*2)/12
    return box(x+(r-.69)*Math.cos(a),y+.36,z+(r-.69)*Math.sin(a),.37,2.4,.37)
  }))
  return Object.freeze({x,y,z,r,mast,lamps})
}))

// A horizontal slice of the basin's 12 plane faces has this same regular
// polygon at every height. Its radius is the maximum of the face-normal
// projections, scaled so a vertex exactly on an axis has its painted radius.
const tan15=Math.tan(Math.PI/12),diag=Math.SQRT1_2/Math.cos(Math.PI/12)
export function poolFloor(pool,x,z,altitude,out){
  const u=wrap(x-pool.x),v=wrap(z-pool.z),a=Math.abs(u),b=Math.abs(v),r=pool.r
  if(a>r||b>r)return
  const side=Math.max(a,b)+tan15*Math.min(a,b),corner=diag*(a+b),d=Math.max(side,corner)
  if(d>r)return
  const rim=d>=r-.69,gradient=rim?0:.047/(r-.69-.35)
  const y=pool.y+(rim?.36:.29+gradient*Math.max(0,d-.35))
  if(y<=out.y||y>altitude+.44)return
  out.y=y;out.structure=pool
  const slope=d<=.35?0:gradient
  out.gx=slope*Math.sign(u)*(corner>side?diag:a>=b?1:tan15)
  out.gz=slope*Math.sign(v)*(corner>side?diag:a>=b?tan15:1)
}
