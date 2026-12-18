import {block,half,wrap} from './grid.js'

// Northbound ridge lines between the existing avenues. Heights and centre
// offsets are in metres. Each hollow decays before the next cross street.
const route=(id,title,zone,x,z,swing,peaks,ink,stone,grip)=>{
  const t={id,title,zone,x,z,swing,peaks,ink,stone,grip,length:block*peaks.length}
  t.flags=peaks.map((h,i)=>{
    const at=z-block*(i+.5)
    return {x:lineX(t,at),z:at}
  })
  return t
}
export function lineX(t,z){return t.x+Math.sin((t.z-z)*Math.PI/block)*t.swing}
export const trails=[
  route('cinder','Cinder Spine',6,-1020,1080,4.4,[4.1,6.45,3.8,7.3,4.35,8.35],0xff904d,0x431e38,.81),
  route('orchid','Orchid Wash',0,-540,-360,-5.7,[3.2,5.25,4.8,6.63,3.94,7.1],0xff75e4,0x2d1f58,.86),
  route('siren','Siren Dunes',7,180,720,5.1,[4.1,6.2,7.7],0x64ffe6,0x552d55,.754)
]
export function trailAt(x,z,edge=0){
  const t=x< -800?trails[0]:x<0?trails[1]:trails[2]
  return Math.abs(x-t.x)<=32+edge&&z<=t.z+edge&&z>=t.z-t.length-edge?t:null
}
export function trailClear(x,z,margin=0){
  const t=trailAt(x,z,margin+1)
  return t&&Math.abs(lineX(t,z)-x)<10+margin
}
const smooth=v=>v<0?0:v>1?1:v*v*(3-2*v)
export function carveTrails(heights,cell,tiles){
  for(const t of trails){
    for(let d=0;d<t.length;d+=cell){
      const offset=d%block,index=Math.floor(d/block)
      if(offset<=15||offset>=105)continue
      const z=t.z-d,x=lineX(t,z)
      const u=(offset-15)/90,profile=Math.sin(Math.PI*u)**2
      const ridge=profile*(1+.085*Math.sin(2*Math.PI*u+index))
      const start=Math.round((wrap(z)+half)/cell)*tiles+(t.x+half)/cell
      for(let dx=-36;dx<=36;dx+=cell){
        const lane=t.x+dx-x,edge=1-smooth((Math.abs(lane)-8)/22)
        const bank=lane*(index%2?-1:1)*.056
        const bowl=.52*smooth((Math.abs(lane)-6)/6)
        heights[start+dx/cell]+=edge*(t.peaks[index]*ridge+profile*(bank+bowl))
      }
    }
  }
}

// The non-periodic ripples under each tyre are small enough to compress
// the suspension without kicking the car into the air. Blend to zero on
// paved crossings. The rigid-body height still uses the shared terrain.
export function dirtWeight(t,x,z,street){
  return smooth((street-12)/9)*(1-smooth((Math.abs(x-lineX(t,z))-7)/6))
}
export function ripple(x,z){
  return .011*Math.sin(z*.964+x*.82)+.009*Math.sin(1.745*z-x*.67)+.007*Math.sin(.53*z-2.59*x)
}

export function paintTrail(mesh,c,elevation){
  const t=trailAt(c.x,c.z)
  if(!t)return
  const index=Math.floor((t.z-c.z)/block)
  const last=index===t.flags.length-1
  for(const sign of [-1,1]){
    for(const dz of [34,20,-21,-36]){
      const z=c.z+dz,x=lineX(t,z)+sign*7.7,y=elevation(x,z)
      mesh.box(x,y-.07,z,.17,.89,.16,t.stone)
      mesh.box(x,y+.66,z,.19,.16,.18,t.ink,2)
    }
    const z=c.z,x=lineX(t,z)+sign*7.7,y=elevation(x,z)
    const top=y+(last?6.6:5.2)
    mesh.box(x,y-.16,z,.21,top-y+.32,.23,t.stone)
    mesh.box(x,y+.4,z,.24,top-y-.6,.08,t.ink,2)
    // Tapered fabric with a fold, a luminous edge and an inward arrow.
    const a=x-sign*.14,b=x-sign*1.14,d=x-sign*2.24
    for(const [u,v,q,r,k] of [[a,b,0,.41,t.stone],[b,d,.41,.13,t.ink]]){
      mesh.quad([u,top,z+q],[v,top,z+r],[v,top-3.7+.51*Math.abs(v-x),z+r],[u,top-3.7+.51*Math.abs(u-x),z+q],k)
      mesh.quad([u,top,z+q],[v,top,z+r],[v,top-.12,z+r],[u,top-.12,z+q],0xffedcb,2)
    }
    for(const j of [-1,1]){
      const h=top-1.6
      mesh.quad([b,h+.61*j,z+.46],[b,h+.33*j,z+.46],[d,h-.12*j,z+.16],[d,h+.12*j,z+.16],t.stone)
    }
    if(last)for(let i=0;i<3;i++)mesh.box(x,y+.65+.43*i,z,.3,.2,.26,0xffefbb,2)
  }
}

// Only evaluate the winding line in its few columns, in the vertex shader.
// No per-pixel search, extra texture, terrain tiles or material variants.
export const trailVertex=`
  vec2 dirtRoute(vec2 p){
    vec2 a=mod(p+${half}.,${half*2}.)-${half}.;
    ${trails.map((t,i)=>`if(abs(a.x-(${t.x}.))<36. && a.y<=${t.z}. && a.y>=${t.z-t.length}.)
      return vec2(abs(a.x-(${t.x}.)-sin(((${t.z}.)-a.y)*${Math.PI/block})*(${t.swing})),${i+1}.);`).join('\n')}
    return vec2(60.,0.);
  }
`
