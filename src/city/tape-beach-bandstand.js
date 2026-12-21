import {tapeBandstand,tapeBenchParts,tapeStage} from './tape-beach-bandstand-plan.js'

const {x,y,z}=tapeBandstand
const cream=0xf5caaa,plum=0x5c3c4f,terra=0x9b655c,teal=0x548986
const paving=0x75566b,trim=0xc38a8d
const {bottom:stageBase,top:stageHeight,outline:square}=tapeStage,panels=10
const shellSections=[[11.9,8.35,-5.7],[11.45,8.2,-2.9],[10.5,7.36,2.1],[8.65,6.12,6.8]]
const lining=[0x97566b,0xb96972,0xca7d7a,0xd78f7d,0xe6a387]

// A small open-air listening court on the dry side of the reef wall.
// The deck and shell stay in one existing tile and use its opaque atlas
// shader; the stage front opens towards the road, clear of the pull-in.
export function paintTapeBandstand(mesh,tile){
  if(tile.x!==60||tile.z!==780)return false
  const p=(u,v,w)=>[x+u,y+v,z+w]
  const box=(u,v,w,a,b,c,ink)=>mesh.box(x+u,y+v,z+w,a,b,c,ink,4)
  for(let i=0;i<square.length;i++){
    const [u,w]=square[i],[a,b]=square[(i+1)%square.length]
    mesh.quad(p(u,stageBase,w),p(a,stageBase,b),p(a,stageHeight,b),p(u,stageHeight,w),terra,4)
    const scale=.014/Math.hypot(a-u,b-w),dx=(b-w)*scale,dz=(u-a)*scale
    const inlay=(X,Y,Z)=>p(X+dx,Y,Z+dz)
    mesh.quad(inlay(u,stageHeight-.18,w),inlay(a,stageHeight-.18,b),
      inlay(a,stageHeight-.08,b),inlay(u,stageHeight-.08,w),cream,2)
  }
  // The clipped timber apron is four broad planks, not a texture overlay.
  for(let i=0;i<square.length;i+=2){
    const v=j=>p(square[j%square.length][0],stageHeight,square[j%square.length][1])
    mesh.quad(v(i),v(i+1),v(i+2),p(0,stageHeight,0),i%4?0x9c6c70:0x9b7061,4)
  }
  const arch=(i,row,inner=0)=>{
    const a=i*Math.PI/panels,[rx,h,d]=shellSections[row]
    return p((rx-inner)*Math.cos(a),stageHeight+.27+(h-inner)*Math.sin(a)-inner*.52,d-.67*Math.sin(a))
  }
  for(let i=0;i<panels;i++){
    const color=lining[Math.min(i,panels-1-i)]
    for(let n=0;n<shellSections.length-1;n++){
      mesh.quad(arch(i,n),arch(i+1,n),arch(i+1,n+1),arch(i,n+1),n===1?color:n===0?terra:plum,4)
    }
    mesh.quad(arch(i,0),arch(i+1,0),arch(i+1,0,.54),arch(i,0,.54),cream,4)
    const a=arch(i,3),b=arch(i+1,3)
    mesh.quad(a,b,[b[0],y+stageHeight,b[2]],[a[0],y+stageHeight,a[2]],i%2?teal:0x497678,4)
  }
  // The sunset inlay is baked enamel, not a screen or an extra light.
  // Put it ahead of the curved back wall; the bandstand remains open.
  const sun=(i,r)=>{const a=i*Math.PI/6;return p(r*Math.cos(a),4.3+r*Math.sin(a),6.02)}
  for(let i=0;i<12;i+=2)mesh.quad(sun(i,2.08),sun(i+1,2.08),sun(i+2,2.08),p(0,4.3,6.02),i<6?0xffc991:0xef936e,2)
  // Slim speaker stacks establish the scale of the stage opening.
  for(const s of [-1,1]){
    box(s*8.15,stageHeight,1.8,1.32,2.5,1.22,plum)
    box(s*8.15,stageHeight+.48,1.16,.83,1.63,.085,0x88747d)
  }

  const slab=(l,r,a,b,h,c)=>mesh.quad(p(l,h,a),p(l,h,b),p(r,h,b),p(r,h,a),c,4)
  for(let n=0;n<3;n++){
    const a=-19+n*3.67,b=Math.min(-8,a+3.67)
    slab(-13,-1.62,a,b,.16,n%2?trim:paving)
    slab(-1.62,1.62,a,b,.16,0xab9a92)
    slab(1.62,13,a,b,.16,n%2?trim:paving)
  }
  for(const [a,b] of [[[-13,-8],[-13,-19]],[[-13,-19],[13,-19]],[[13,-19],[13,-8]]]){
    const [u,w]=a,[U,W]=b
    mesh.quad(p(u,-.04,w),p(U,-.04,W),p(U,.16,W),p(u,.16,w),plum,4)
  }
  const benchTone=[plum,teal,terra]
  for(const [i,part] of tapeBenchParts.entries())box(...part,benchTone[i%3])
  return true
}
