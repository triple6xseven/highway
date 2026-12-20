// The south gantry was painted as crossing ribbons. Give it a structural
// reading with closed folded shells on the same upright and span centerlines.
export const southGantryZ=166
const graphite=0x303a53,underside=0x21384a,ceramic=0xc0cfd2,sidePlate=0x6992a2,cap=0xe6e1d6
const tint=0x60ffe5

export function paintSouthGantry(m,x,y,z){
  for(const s of [-1,1]){
    const u=(a,h,d)=>[x+s*a,y+h,z+d]
    const box=(a,h,d,w,t,l,c,mode)=>m.box(x+s*a,y+h,z+d,w,t,l,c,mode)
    box(13.9,-.12,0,3.0,.62,3.3,graphite,4)
    box(13.9,.45,0,2.38,.41,2.48,cap)
    // Facing panels taper from the verge, then fold up and in. At road
    // height nothing reaches closer than the existing upright footprint.
    const sections=[[13.9,.82,1.90,1.92],[13.88,5.94,1.15,1.63],
      [12.93,9.43,1.25,1.65],[11.68,11.93,1.60,1.77],[7.04,14.62,1.18,1.53],[5.53,15.10,1.42,1.48]]
    const corner=([a,h,w,d],i,j,depth=0)=>u(a+i*w*.5,h+depth,j*d*.5)
    for(let i=0;i<sections.length-1;i++){
      const a=sections[i],b=sections[i+1]
      for(const face of [-1,1])
        m.quad(corner(a,-1,face),corner(a,1,face),corner(b,1,face),corner(b,-1,face),i<3?ceramic:sidePlate,4)
      for(const side of [-1,1])
        m.quad(corner(a,side,-1),corner(a,side,1),corner(b,side,1),corner(b,side,-1),side<0?underside:graphite)
    }
    for(const a of [sections[0],sections.at(-1)])
      m.quad(corner(a,-1,-1),corner(a,1,-1),corner(a,1,1),corner(a,-1,1),graphite)
    // Scarf plates and a short face inset, rather than a new light strip.
    for(const j of [-1,1]){
      m.quad(u(11.04,11.89,j*.906),u(12.27,11.86,j*.906),u(9.71,13.50,j*.864),u(8.86,13.42,j*.864),cap)
      m.quad(u(13.77,1.03,j*.968),u(14.03,1.03,j*.968),u(13.99,5.68,j*.844),u(13.75,5.68,j*.844),tint,2)
    }
  }
  m.box(x,y+14.76,z,12.2,.56,1.56,sidePlate,4)
  m.box(x,y+15.30,z,12.54,.18,1.72,cap)
  m.box(x,y+11.57,z,23.1,.20,.47,graphite)
}
