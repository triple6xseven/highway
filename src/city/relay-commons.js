import {elevation} from './atlas.js'
import {chunkIndex} from './blocks.js'

// Follow the terminal traces off the south cross street. Stop in the
// inspection court or pick any of the bays facing the neighbouring meet.
export const relayCommons=Object.freeze({x:547,z:-634})
const home=chunkIndex(relayCommons.x,relayCommons.z)
const basalt=0x32304e,concrete=0x58526b,asphalt=0x3f3c59,indigo=0x444767
const mint=0x86f5e1,peach=0xffab77,rim=0x737495,glass=0x211c38
const strips=[524,532,541,553.55],panels=[-648,-641,-634,-627,-619]
const cells=[[indigo,asphalt,basalt],[asphalt,indigo,basalt],
  [indigo,asphalt,basalt],[asphalt,indigo,basalt]]
const bars=[.23,.38,.82,.59,1.43,1.12,2.4,1.72,.95,1.38,.49,.79,.31]

// The wall display uses the game's existing softly animated glass finish.
// It projects no light and has no independent mesh, texture or collider.
function terminal(mesh,tower){
  const face=tower.x-tower.w*.5,y=elevation(tower.x,tower.z)
  const p=(u,v,depth)=>[face-depth,y+v,tower.z+u]
  const panel=(a,b,c,d,ink,mode=0,depth=.046)=>
    mesh.quad(p(a,b,depth),p(c,b,depth),p(c,d,depth),p(a,d,depth),ink,mode)
  const border=(u0,u1,v0,v1,corner,ink,depth)=>{
    panel(u0+corner,v0,u1-corner,v1,ink,0,depth)
    for(const s of [-1,1]){
      const x=s<0?u0:u1,inner=x-s*corner
      mesh.quad(p(inner,v0,depth),p(x,v0+corner,depth),p(x,v1-corner,depth),p(inner,v1,depth),ink)
    }
  }
  border(-7.3,7.3,2.76,9.78,.64,rim,.032)
  border(-7.08,7.08,2.98,9.56,.54,glass,.064)
  panel(-6.48,4.76,6.48,4.88,0x53566e,0,.082)
  panel(-6.48,3.83,6.48,3.94,0x53566e,0,.082)
  for(let i=0;i<bars.length;i++){
    const u=(i-6)*.88
    panel(u-.27,4.09,u+.27,4.10+bars[i],i>7?peach:mint,7,.103)
  }
  // An opposing stripe and broken notches make the terminal legible
  // without tiny lettering or fine repeated scanning patterns.
  panel(-6.42,8.06,-6.12,8.84,peach,2,.106)
  panel(-5.83,8.06,-5.53,8.84,peach,0,.106)
  panel(3.90,8.14,6.31,8.68,0x45496c,0,.104)
  panel(4.10,8.27,5.48,8.55,mint,2,.111)
  const letters=[
    [[0,0,0,1],[0,1,.65,1],[.65,1,.65,.53],[.65,.53,0,.53],[.24,.53,.72,0]],
    [[0,0,0,1],[0,1,.68,1],[0,.54,.52,.54],[0,0,.68,0]],
    [[0,1,0,0],[0,0,.65,0]],
    [[0,0,.27,1],[.27,1,.48,1],[.48,1,.73,0],[.15,.44,.60,.44]],
    [[0,1,.35,.53],[.70,1,.35,.53],[.35,.53,.35,0]]
  ]
  const stroke=([u,v,s,t],i)=>{
    const a=1.18*(-2.32+i*1.04+u),b=7.49+1.12*v
    const c=1.18*(-2.32+i*1.04+s),d=7.49+1.12*t
    const k=.061/Math.hypot(d-b,c-a),dx=(d-b)*k,dy=(a-c)*k
    mesh.quad(p(a-dx,b-dy,.116),p(c-dx,d-dy,.116),p(c+dx,d+dy,.116),p(a+dx,b+dy,.116),mint,2)
  }
  for(const [i,strokes] of letters.entries())for(const item of strokes)stroke(item,i)
}

export function paintRelayCommons(mesh,tile){
  if(chunkIndex(tile.x,tile.z)!==home)return false
  const surface=(x,z,h)=>[x,elevation(x,z)+h,z]
  const path=(a,b,c,d,ink,mode=0,h=.068)=>mesh.quad(
    surface(a,b,h),surface(a,d,h),surface(c,d,h),surface(c,b,h),ink,mode)
  // Large panels avoid shimmering subpixel grids. No raised geometry is
  // placed in the pull-in, bays, or through-route to Relay Yard.
  path(524,-648,553.55,-619,concrete,4,.038)
  for(let i=0;i<panels.length-1;i++)for(let j=0;j<strips.length-1;j++){
    path(strips[j]+.105,panels[i]+.105,strips[j+1]-.105,panels[i+1]-.105,cells[i][j],4,.052)
  }
  path(544.2,-619,551.87,-615.24,asphalt,4,.052)
  for(const x of [545.72,550.28]){
    path(x,-638,x+.34,-615.29,0x398f9d,0,.077)
    for(const z of [-631.8,-624.3,-617.6])path(x,z,x+.34,z+1.25,mint,2,.085)
  }
  // Three recessed bay markings; nothing new to collide with.
  for(const z of [-646.4,-638,-629.6]){
    path(525.3,z,535.3,z+.40,0x83748f)
    path(525.3,z+.40,525.7,z+5.25,0x83748f)
    path(526.34,z+1.29,526.72,z+3.99,peach)
    path(527.04,z+1.62,527.42,z+3.66,peach)
  }
  const chevrons=[[544.72,-641.1,548.11,-643.28],[544.72,-639.64,548.11,-641.82]]
  for(const [a,b,x,z] of chevrons){
    mesh.quad(surface(a,b,.085),surface(x,z,.085),surface(x,z+.69,.085),surface(a,b+.57,.085),mint,2)
    mesh.quad(surface(x,z,.085),surface(551.57,b,.085),surface(551.57,b+.57,.085),surface(x,z+.69,.085),mint,2)
  }
  // Use the physical facade rather than a free-standing visual-only prop.
  // If that building is moved or replaced, keep the courtyard, not a floating screen.
  const tower=tile.solids.find(b=>b.kind==='tower'&&Math.abs(b.x-565.82)<.05&&Math.abs(b.z+635.96)<.05&&b.d>=16&&b.top>10)
  if(tower)terminal(mesh,tower)
  return true
}
