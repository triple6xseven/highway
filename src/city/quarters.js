// Built into the existing tile batches. Bases use the collision footprints.
import {hash,elevation} from './atlas.js'
import {canopyStem,canopyStemHeight} from './canopy-stems.js'
const tau=2*Math.PI
export function winterWalk(m,c){
  if(c.x!==900||Math.abs(c.z+660)>120)return
  for(const z of [c.z-26,c.z+26]){
    const y=elevation(840,z)+9
    for(let i=0;i<24;i++){
      const x=828+i,h=y+.022*(i-12)**2,end=y+.022*(i-11)**2
      m.quad([x,h,z],[x+1,end,z],[x+1,end+.07,z],[x,h+.07,z],0xf1ba76,2)
      const tint=[0xff325a,0xffdb77,0x65faff,0x69ffa4][i%4]
      m.box(x,h-.41,z,.23,.42,.23,tint,2)
      if(i%2===0)m.glow(x,h-.32,z,tint,2)
    }
    for(const side of [-1,1]){
      const x=840+side*13
      for(let j=0;j<7;j++){
        const a=z+j*4-12
        m.box(x,elevation(x,a)-.2,a,2.4,.46+.45*hash(a),4.09,0xd3eaff)
      }
    }
  }
}
export function quarterArt(m,b){
  const {kind,x,z,w,d,y,top:t,serial:i}=b
  if(kind==='lodge'){
    m.box(x,y,z,w,t-y,d,0x842f45)
    m.box(x,t,z,w+1,.62,d+1,0xe4efff)
    for(const side of [-1,1]){
      const a=z+side*(d/2+.05)
      for(let j=-2;j<=2;j++)m.box(x+j*w*.185,t-4,a,w*.1,2.4,.15,0xffb855,2)
      m.box(x,t-.6,a,w,.22,.18,0xff427a,2)
    }
    return true
  }
  if(kind!=='fir'&&kind!=='canopy'&&kind!=='orbit')return false
  const base=y+6,h=t-base
  function skirt(height,r,up,r2,col,n=9){
    const p=(j,r,y)=>[x+r*Math.cos(j*tau/n),height+y,z+r*Math.sin(j*tau/n)]
    for(let j=0;j<n;j++)m.quad(p(j,r,0),p(j+1,r,0),p(j+1,r2,up),p(j,r2,up),col)
  }
  if(kind==='fir'){
    skirt(y,.58,6+h*.69,.21,0x513047,7)
    for(let j=0;j<4;j++){
      const r=h*(.195-.035*j),a=base+h*(.12+.19*j)
      skirt(a,r,h*.31,.1,j%2?0x175e63:0x124257)
      skirt(a+h*.1,r*.71,h*.22,0,0xe4f6ff)
      for(let k=0;k<6;k++){
        const theta=(k+j*.45)*tau/6
        m.glow(x+Math.sin(theta)*r,a+.22,z+Math.cos(theta)*r,[0xff536c,0xffca52,0x56ffff][(j+k)%3],2.6)
      }
    }
    m.box(x,t-.18,z,3,.55,.55,0xffc364,2)
    m.box(x,t-1.6,z,.6,3.8,.6,0xffe6a1,2)
    m.glow(x,t,z,0xffb144,8)
  }else if(kind==='canopy'){
    const stem=canopyStem(b),height=canopyStemHeight(b,stem)
    if(i%3===0){
      skirt(y,stem.base,height,stem.tip,0x432d4b,stem.n)
      for(let j=0;j<4;j++)skirt(t-28+j*10,26-j*4,24,1,[0x13555b,0x137677,0x229c89,0x49cda2][j])
      return true
    }
    const r=14+hash(i)*12,cap=[0xdf5086,0x725be4,0x28cfc0][i%3]
    skirt(y,stem.base,height,stem.tip,0x695179,stem.n)
    skirt(t-6,3,6,r,0xffae85,12)
    skirt(t,r,8,r*.63,cap,12)
    skirt(t+8,r*.63,4,0,cap,12)
    for(let k=0;k<8;k++){
      const a=x+.89*r*Math.sin(k*tau/8),c=z+.89*r*Math.cos(k*tau/8),len=5+hash(i+k)*12
      m.box(a,t-len,c,.18,len,.18,0x7d659d)
      m.glow(a,t-len,c,0xffd689,5)
    }
    for(let k=0;k<5;k++)skirt(base+3+k*4,4+k%2*2,1.3,3,cap,6)
  }else{
    m.box(x,y,z,w,h+6,d,0x25183e,1)
    for(let j=0;j<4;j++)m.box(x,t-j*1.1,z,w+1,.34,d+1,0xffb853,2)
    const a=t+16,tilt=hash(i)*Math.PI
    for(let j=0;j<3;j++){
      const angle=tilt+j*1.047
      const p=(k,r)=>[x+Math.cos(angle)*r*Math.cos(k*tau/24),a+r*Math.sin(k*tau/24),z+Math.sin(angle)*r*Math.cos(k*tau/24)]
      for(let k=0;k<24;k++)m.quad(p(k,13),p(k+1,13),p(k+1,13.38),p(k,13.38),j===1?0x80eaff:0xffbc56,2)
    }
    skirt(a-6,0,6,4,0xff6d65,6)
    skirt(a,4,6,0,0xffde7d,6)
    m.glow(x,a,z,0xff992d,17)
  }
  return true
}
