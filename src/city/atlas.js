import {bells} from './keep-plan.js'

// Chertogi Goroda. Metres, +X east, +Z south. Heading is clockwise from
// north. All positions, including camera offsets and LAN distances, live
// on the same square torus. Render tiles use the nearest periodic image.
export const cityVersion=1
export const block=160, district=640, size=1920, half=size/2
export const wrap=n=>n-size*Math.floor((n+half)/size)
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const smooth=(a,b,n)=>{
  const t=clamp((n-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
export const hash=n=>{
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
export const distance=(x,z,a,b)=>Math.hypot(wrap(x-a),wrap(z-b))
export const zones=[
  {name:'Orchid Maze',sub:'Find the three moon seeds under the caps',color:'#dc8bff',sky:0x492484,haze:0xff9ede,land:0x502779,chord:[57,64,69,76]},
  {name:'Abyss Choir',sub:'Play the five notes under the eclipse',color:'#62faff',sky:0x03082c,haze:0x1385b0,land:0x075678,chord:[50,57,65,72,76]},
  {name:'Signal East',sub:'Weave through nine alternating gates',color:'#fe91d5',sky:0x260d60,haze:0xcf478f,land:0x271f59,chord:[52,59,64,71]},
  {name:'Asterion',sub:'Drift through the three temple gates',color:'#ffde88',sky:0x23488c,haze:0xffc398,land:0xc78770,chord:[50,57,62,66]},
  {name:'Helios Plaza',sub:'Take the north road to the orbital radar',color:'#7dffe7',sky:0x361374,haze:0xff739b,land:0x48254e,chord:[53,60,67,72]},
  {name:'Glassline',sub:'Fly through the tower or jump the rooftops',color:'#79d4ff',sky:0x0d0e41,haze:0x794ada,land:0x26255f,chord:[45,52,60,67]},
  {name:'Mount Lyra',sub:'Descend the lantern pass to the sky ramp',color:'#ff9973',sky:0x111949,haze:0x8263a8,land:0x272748,chord:[50,53,60,69]},
  {name:'Tape Beach',sub:'Launch off the sunset runway',color:'#ffcd8b',sky:0x6034a3,haze:0xff9579,land:0xc16b7c,chord:[55,62,69,71]},
  {name:'Night Basilica',sub:'Find the four orbiting seals',color:'#d7b4ff',sky:0x080422,haze:0x49266f,land:0x351847,chord:[45,52,59,62,69]}
]
zones.forEach((v,i)=>{v.id=i;v.x=(i%3-1)*district;v.z=(Math.floor(i/3)-1)*district})
export const region=(x,z)=>Math.round(wrap(x)/district)+3*Math.round(wrap(z)/district)+4
const peak=(v,start,end)=>1-smooth(start,end,Math.abs(v))
export function hairpin(z){
  const u=clamp((wrap(z)-480)/391,0,1)
  const wave=Math.sin(u*Math.PI)
  return Math.sin(u*Math.PI*4)*wave*wave*83
}
export function elevation(x,z){
  x=wrap(x);z=wrap(z)
  const sx=wrap(x+640)
  const ridge=peak(sx,70,315)
  const y=ridge*peak(wrap(z-792),12,313)*64
  const road=x-160*Math.round(x/160)
  const garden=peak(wrap(x+587),0,406)*peak(wrap(z+603),0,324)
  const swells=peak(x,0,320)*peak(wrap(z-636),0,315)
  return y+garden*(9+6*Math.sin(.028*x)*Math.cos(.025*z))+
    swells*(.5+.5*Math.cos(.037*z))*(2.5+3*Math.sin(.025*x))*smooth(17,70,Math.abs(road))
}
export function street(x,z){
  const column=block*Math.round(x/block)
  const e=wrap(column)===-640
  const dx=Math.abs(x-column-(e?hairpin(z):0))
  const dz=Math.abs(z-block*Math.round(z/block))
  return Math.min(dx,dz)
}

// On the two launch streets the buildings are solid below the windows.
// Every ramp and floor is shared by the road mesh, tyres and crash solver.
export const ramps=[
  {name:'Skyglass',x:640,z:130,w:15,d:34,h:5.35,base:0},
  {name:'Roofline',x:800,z:130,w:15,d:39,h:5.08,base:0},
  {name:'Lift',x:800,z:48,w:29,d:17,h:2.26,base:8},
  {name:'Lift',x:800,z:-65,w:28,d:19,h:2.55,base:8},
  {name:'Long jump',x:0,z:545,w:20,d:38,h:6.7,base:0},
  {name:'Moonshot',x:-640,z:410,w:15,d:23,h:4,base:0}
]
for(const ramp of ramps)ramp.base+=elevation(ramp.x,ramp.z)
export function rampLevel(r,z){
  const t=clamp(1-wrap(z-r.z)/r.d,0,1)
  return r.base+r.h*t*(.14+.86*t)
}
export function rampGrade(r,z){
  const t=clamp(1-wrap(z-r.z)/r.d,0,1)
  return -r.h*(.14+1.72*t)/r.d
}
export const roofs=[
  {x:640,z:68,w:42,d:72,h:8.5,kind:'atrium'},
  {x:640,z:68,w:42,d:72,y:25,h:93,kind:'crown'},
  {x:640-15,z:68,w:12,d:72,y:8.5,h:16.5,kind:'rib'},
  {x:640+15,z:68,w:12,d:72,y:8.5,h:16.5,kind:'rib'},
  {x:800,z:76,w:36,d:56,h:8,kind:'roof'},
  {x:800,z:-21,w:35,d:88,h:8,kind:'roof'},
  {x:800,z:-132,w:39,d:82,h:10,kind:'roof'}
]
const step=(id,title,zone,x,z,targetX,targetZ,help,card='')=>({
  id,title,zone,x,z,targetX,targetZ,help,card,angle:0
})
export const activities=[
  step('orbital','Orbital radar',4,0,127,0,-203,'Pass beneath the scanning eye at speed','radar'),
  step('choir','Abyss Choir',1,0,-375,0,-454,'Follow the cyan notes to play the chord'),
  step('glass','Through the glass',5,640,301,640,130,'Aim north · Clear the window at 115–190 km/h'),
  step('roofs','Roof runner',5,800,301,800,130,'Line up the three rooftops · 120–180 km/h'),
  step('slalom','Signal slalom',2,640,-378,640,-443,'Cross nine gates in order · Fastest time','slalom'),
  step('drift','Temple drift',3,-640,241,-640,148,'Slide through gold gates at 10° or more','drift'),
  step('seeds','Moon garden',0,-640,-413,-640,-497,'Find three seeds under the giant orchids'),
  step('long','Sunset flight',7,0,777,0,545,'Keep the car straight through the landing','jump'),
  step('lyra','Lantern run',6,-640,875,-640,410,'Clear seven lanterns and jump from the shrine'),
  step('keep','Drowned Court',8,640,921,640,848,'Keep north through seven bells · Reach the far gate'),
  step('seals','Black sun',8,640,871,640,754,'Collect all four seals around the cathedral'),
  step('beam','Midnight radar',2,800,-388,800,-739,'Stay between the violet beams','radar'),
  step('dawn','Dawn radar',3,-800,214,-800,-148,'Go flat out past the marble columns','radar')
]
export const gates=[]
function gate(event,x,z,width=8){
  gates.push({event,x,z,width,index:gates.length,order:gates.filter(g=>g.event===event).length})
}
for(const a of activities)if(a.card==='radar')gate(a.id,a.targetX,a.targetZ,14)
for(let i=0;i<9;i++)gate('slalom',640+(i?i%2?5.7:-5.7:0),-443-46*i,8.9)
for(let i=0;i<3;i++)gate('drift',-640+[0,6,-6][i],148-118*i,19)
for(let i=0;i<5;i++)gate('choir',[0,4.7,0,-4.7,0][i],-454-81*i,11)
for(const [x,z] of [[-640,-497],[-797,-640],[-482,-750]])gate('seeds',x,z,14)
for(const [x,z] of [[640,754],[532,640],[640,525],[751,640]])gate('seals',x,z,14)
for(const z of [832,767,702,637,572,507,438])gate('lyra',-640+hairpin(z),z,23)
for(const z of bells)gate('keep',640,z,19)
for(const a of activities)a.gates=gates.filter(g=>g.event===a.id)
export const eventById=Object.fromEntries(activities.map(a=>[a.id,a]))
export const category=id=>eventById[id]?.card||id
export const maxDriverCount=4
