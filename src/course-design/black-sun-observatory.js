// A radio survey station on the outside of Black Sun's closing approach.
// A yawed dish and stepped instrumentation line, not a rosette/sun emblem.
// Every facet uses the same opaque and lamp batches as the road shoulders.
const colour={basalt:0x282837,cement:0x555361,floor:0x393b4e,graphite:0x22273d,
  alloy:0x8496ab,shade:0x5e7189,plates:0x47566c,paper:0xffe6c6,glint:0xd9eced,
  amber:0xf9aa66,red:0xff6468}
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const plus=(a,b)=>a.map((x,i)=>x+b[i])
const mul=(a,t)=>a.map(x=>x*t)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>mul(a,1/Math.hypot(...a))

export function paintBlackSunObservatory(first,end,width,api,{station=2120,side=1,base=-3.15}={}){
  const {anchor,v,tri,glow,isTunnel,tougeGrade}=api
  if(station<first||station>=end||isTunnel?.(station))return
  anchor(station)
  const k=side<0?-1:1,grade=tougeGrade?.(station)??0,C=colour
  // Native route vertices add grade*z. Survey structures stay level.
  const p=(x,y,z,c,t=1)=>v(k*x/width,base+y-grade*z,z,c,t)
  const P=([x,y,z],c,t=1)=>p(x,y,z,c,t)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const panel=(a,b,c,d,ink)=>q(P(a,ink,.88),P(b,ink,1.05),P(c,ink),P(d,ink,.94))
  const lamp=(x,y,z,c,r)=>glow(k*x/width,base+y-grade*z,z,c,r)
  function outline(coords,lo,hi,top,face){
    const n=coords.length
    const bottom=coords.map(([x,z])=>p(x,lo,z,face,.67))
    const wall=coords.map(([x,z],i)=>p(x,hi,z,face,.88+.045*i))
    const roof=coords.map(([x,z])=>p(x,hi,z,top))
    for(let i=1;i<n-1;i++)tri(roof[0],roof[i],roof[i+1])
    for(let i=0;i<n;i++){const j=(i+1)%n;q(bottom[i],bottom[j],wall[j],wall[i])}
  }
  function block(x,y,z,w,h,d,c,facade=c){
    const a=x-w*.5,b=x+w*.5,L=z-d*.5,R=z+d*.5
    outline([[a,L],[b,L],[b,R],[a,R]],y-h*.5,y+h*.5,c,facade)
  }
  function beam(a,b,w,c){
    const f=unit(sub(b,a)),u=mul(unit(cross(f,Math.abs(f[1])>.91?[1,0,0]:[0,1,0])),w*.5)
    const t=mul(unit(cross(f,u)),w*.5)
    const rim=[plus(u,t),sub(u,t),mul(plus(u,t),-1),sub(t,u)]
    const l=rim.map((r,i)=>P(plus(a,r),c,.78+.07*i))
    const h=rim.map((r,i)=>P(plus(b,r),c,.90+.06*i))
    q(...l);q(...h)
    for(let i=0;i<4;i++){const j=(i+1)%4;q(l[i],l[j],h[j],h[i])}
  }

  // The rock shelf falls away to the outside of the bend. Foundations
  // are stepped down into it, rather than a platform suspended in air.
  outline([[18.6,-7.7],[22.4,-12.1],[34.9,-12.1],[39.2,-4.8],[38.1,10.4],[32.5,13.2],[20.7,10.8]],
    -8.55,-.70,C.basalt,C.basalt)
  outline([[19.45,-8.7],[23.25,-11.2],[34.35,-11.1],[37.25,-5.80],[36.65,8.48],[31.7,11.44],[20.88,9.78]],
    -.71,.28,C.floor,C.cement)
  block(26.4,1.46,4.7,9.2,2.38,7.36,C.plates,C.graphite)
  block(26.6,2.69,4.62,9.49,.22,7.66,C.floor,C.cement)
  block(29.48,2.93,6.12,2.29,.35,1.61,C.plates)
  block(29.66,3.16,6.37,1.40,.19,1.20,C.shade)
  panel([22.13,1.42,.992],[30.75,1.42,.992],[30.75,1.52,.992],[22.13,1.52,.992],C.paper)
  for(const z of [-3.1,1.2,5.5])block(20.64,.72,z,.105,.94,.13,C.alloy,C.cement)
  for(let i=0;i<2;i++){
    const x=22.8+i*2.9
    panel([x,1.20,.978],[x+1.98,1.20,.978],[x+1.98,1.63,.978],[x,1.63,.978],C.plates)
    panel([x+.06,1.57,.961],[x+1.92,1.57,.961],[x+1.92,1.62,.961],[x+.06,1.62,.961],C.amber)
  }

  // Asymmetric yoke carries a pale, off-axis segmented antenna. A small
  // feed arm gives scale and reads as scientific equipment at speed.
  const center=[29.3,12.08,-1.85],normal=unit([-.38,.69,-.61])
  const right=unit(cross(normal,[0,1,0])),up=cross(right,normal)
  const local=(u,w,z)=>plus(center,plus(plus(mul(right,u),mul(up,w)),mul(normal,z)))
  const bowl=(u,w,z,c,t=1)=>P(local(u,w,z),c,t)
  beam([25.0,.37,-3.38],local(-3.17,-2.61,-.77),.74,C.plates)
  beam([32.9,.37,-3.11],local(2.94,-2.43,-.86),.83,C.plates)
  beam([26.4,3.13,1.55],local(-2.01,-1.24,-1.38),.53,C.shade)
  beam([31.9,3.00,1.65],local(1.95,-1.43,-1.38),.56,C.shade)
  const N=20,radius=5.34,sy=.84
  const origin=bowl(0,0,-1.78,C.shade),inner=[],middle=[],lip=[],back=[]
  for(let i=0;i<N;i++){
    const t=i/N*2*Math.PI,x=radius*Math.cos(t),y=radius*Math.sin(t)*sy
    const bright=.91+.115*Math.sin(t+.73)
    inner.push(bowl(x*.57,y*.57,-1.22,C.shade,bright))
    middle.push(bowl(x*.93,y*.93,-.19,C.alloy,bright))
    lip.push(bowl(x,y,0,t>0&&t<Math.PI?C.glint:C.alloy,bright))
    back.push(bowl(x*.984,y*.984,-.25,C.plates,bright))
  }
  for(let i=0;i<N;i++){
    const j=(i+1)%N
    tri(origin,inner[i],inner[j])
    q(inner[i],inner[j],middle[j],middle[i])
    q(middle[i],middle[j],lip[j],lip[i])
    q(lip[i],lip[j],back[j],back[i])
  }
  const focus=local(-.47,-.15,3.64)
  for(const [x,y,z] of [[-4.11,-1.19,-.4],[3.79,-1.91,-.5],[-.56,3.92,-.31]]){
    beam(local(x,y,z),focus,.095,C.alloy)
  }
  beam(local(-.5,-.15,3.30),local(-.45,-.15,3.99),.32,C.glint)

  // Sensor line terraces away from the aperture, never radial. Every mast
  // stops short of the dish. Only two safety indicators get a glow point.
  const masts=[[[21.6,.4,-6.2],[22.9,7.9,-5.74]],[[33.3,.4,6.7],[34.09,11.4,6.23]],
    [[35.64,.34,3.8],[36.22,8.35,3.57]]]
  for(const [foot,tip] of masts){
    beam(foot,tip,.287,C.shade)
    const at=.72,rail=plus(mul(foot,1-at),mul(tip,at))
    beam(plus(rail,[-.78,.01,0]),plus(rail,[.61,.12,0]),.071,C.alloy)
  }
  beam([34.05,11.02,6.28],[34.09,11.43,6.23],.147,C.red)
  lamp(34.09,11.43,6.23,C.red,1.27)
  lamp(22.7,1.58,.89,C.amber,1.05)
}
