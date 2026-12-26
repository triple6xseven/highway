import {trails,carveTrails} from './trails.js'
import {block,district,size,half,wrap} from './grid.js'
import {climbs,entryGate} from './climbs.js'
import {biomes,localBiome} from './biomes.js'
import {bells} from './keep-plan.js'
import {cityBoardFor} from './record-format.js'

// Chertogi Goroda. Metres, +X east, +Z south. Heading is clockwise from
// north. All positions, including camera offsets and LAN distances, live
// on the same square torus. Render tiles use the nearest periodic image.
export {cityVersion} from './record-format.js'
export const quarters=['Solstice Square','Little Giant Wood','Orrery Court']
export function quarter(x,z){
  const i=Math.round((z+660)/720)
  return x>=720&&x<1080&&i>=0&&i<3&&Math.abs(z+660-720*i)<180?i:-1
}
export {block,district,size,half,wrap}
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
// The reclaimed reef sits inside a rounded pressure barrier. The same
// boundary anchors the mesh, the refracted lighting and the audio mix.
export const reefCenter=840
const reefX=352,reefZ=550,reefCorner=32
export function reefBoundary(x,z){
  const a=Math.abs(wrap(x))-reefX+reefCorner
  const b=Math.abs(wrap(z+reefCenter))-reefZ+reefCorner
  return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-reefCorner
}
export function reefOutline(){
  const ring=[]
  for(let quarter=0;quarter<4;quarter++){
    const start=quarter*Math.PI/2
    const x=(reefX-reefCorner)*Math.sign(Math.cos(start+Math.PI/4))
    const z=(reefZ-reefCorner)*Math.sign(Math.sin(start+Math.PI/4))-reefCenter
    for(let i=0;i<=10;i++){
      const a=start+i*Math.PI/20
      ring.push([x+reefCorner*Math.cos(a),z+reefCorner*Math.sin(a)])
    }
  }
  return [...ring,ring[0]]
}
export function oceanDepth(x,z){
  return 1-smooth(-20,5,reefBoundary(x,z))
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
const band=x=>clamp(Math.round(wrap(x)/district),-1,1)
// Keep historic building seeds and breakable IDs independent of map labels.
export const mapDistrict=(x,z)=>Math.floor((wrap(x)+half)/(size/3))+3*Math.floor((wrap(z)+half)/(size/3))
export const districtName=(x,z)=>localBiome(x,z)?.title??quarters[quarter(x,z)]??zones[mapDistrict(x,z)].name
export const region=(x,z)=>band(x)+3*band(z)+4
// Height samples describe both the road mesh and contact surface. Build a
// periodic 3 m lattice from separable curves, one set of samples per axis.
// The two triangles in a cell use the same diagonal as THREE.PlaneGeometry.
export const cell=3, tiles=size/cell
export const heights=new Float32Array(tiles*tiles)
export const bends=new Float32Array(tiles)
const peak=(v,start,end)=>1-smooth(start,end,Math.abs(v))
export function fillRelief(target,east,south){
  // The axis curves have compact support. Visit only their nonzero
  // columns, in the original term order. Keep the whole row at double
  // precision until writing it back to the shared Float32 terrain.
  const width=east.length,row=new Float64Array(width)
  const axes=['ridge','garden','shelf','trench','dune','west','east','boulevard'].map(name=>{
    const values=Float64Array.from(east,x=>x[name]),spans=[]
    for(let i=0;i<width;){
      while(i<width&&values[i]===0)i++
      const start=i
      while(i<width&&values[i]!==0)i++
      if(i>start)spans.push([start,i])
    }
    return {name,values,spans}
  })
  const petals=Float64Array.from(east,x=>x.petal)
  for(let j=0;j<south.length;j++){
    const z=south[j]
    row.fill(0)
    for(const {name,values,spans} of axes){
      const amount=z[name]
      if(amount===0)continue
      for(const [a,b] of spans){
        if(name==='garden')for(let i=a;i<b;i++)row[i]+=values[i]*amount*(10+5.5*petals[i]*z.petal)
        else if(name==='trench')for(let i=a;i<b;i++)row[i]-=values[i]*amount
        else for(let i=a;i<b;i++)row[i]+=values[i]*amount
      }
    }
    target.set(row,j*width)
  }
}
function relief(){
  const east=[],south=[]
  for(let i=0;i<tiles;i++){
    const a=cell*i-half
    const u=clamp((a-333)/339,0,1)
    bends[i]=Math.sin(u*Math.PI*4)*Math.sin(u*Math.PI)**2*57
    const lyra=a<0?a+size:a
    east.push({
      shelf:peak(a+120,16,82),
      trench:peak(a-120,17,76),
      ridge:peak(wrap(a+district),66,223),
      garden:peak(wrap(a+444),0,264),
      petal:Math.sin(.034*a),
      dune:peak(a,0,205)*smooth(16,54,Math.abs(a-block*Math.round(a/block)))*(3+2*Math.sin(.041*a)),
      west:peak(wrap(a+238),24,121),
      east:peak(wrap(a-245),19,137),
      boulevard:peak(wrap(a+120),0,54)+peak(wrap(a-120),0,67)
    })
    south.push({
      shelf:18*peak(wrap(a+900),42,207)+10*peak(wrap(a-900),12,143),
      trench:10*peak(wrap(a+780),39,155)+9*peak(wrap(a-1020),36,167),
      ridge:smooth(316,649,lyra)*(1-smooth(683,940,lyra))*59,
      garden:peak(wrap(a+432),0,235),
      petal:Math.cos(.028*a),
      dune:peak(wrap(a-493),0,217)*(.5+.5*Math.cos(.045*a)),
      west:peak(wrap(a-21),0,201)*18+peak(wrap(a+282),0,172)*12,
      east:peak(wrap(a+156),32,217)*27+peak(wrap(a-365),0,171)*13,
      boulevard:peak(a,0,286)*(4.2+3.1*Math.sin(.047*a))+peak(wrap(a+521),0,210)*13
    })
  }
  fillRelief(heights,east,south)
}
relief()
carveTrails(heights,cell,tiles)
// Cut a shallow shelf into the hillside and the seabed at the two banked
// gates. Terrain, tyre normals and the GPU displacement field share it.
for(const g of climbs){
  if(g.index!==0&&g.index!==3)continue
  const i=(g.x+half)/cell,j=(g.z+half)/cell
  const base=heights[i+j*tiles]
  for(let d=-14;d<=38;d++){
    const row=(j+d*g.dir)*tiles
    for(let k=-13;k<=13;k++){
      const n=row+i+k
      const t=(1-smooth(8,38,Math.abs(k)*cell))*smooth(-42,-9,d*cell)*(1-smooth(88,114,d*cell))
      heights[n]+=(base-heights[n])*t
    }
  }
}
// At Foxfire and Kestrel the Orchid hillside breaks through the asphalt.
// Level just the tunnel bed and feather it back into the hillside. Both
// tyres and pavement share this lattice; the route origin stays fixed.
for(const g of climbs){
  if(g.id!=='ridge2'&&g.id!=='ridge9')continue
  const i=(g.x+half)/cell,j=(g.z+half)/cell,base=heights[i+j*tiles]
  for(let d=-4;d<=17;d++)for(let k=-8;k<=8;k++){
    const n=i+k+(j+d*g.dir)*tiles,t=(1-smooth(12,24,Math.abs(k)*cell))*
      smooth(-12,-3,d*cell)*(1-smooth(33,51,d*cell))
    heights[n]+=(base-heights[n])*t
  }
}
export function hairpin(z){
  const v=(wrap(z)+half)/cell,j=Math.floor(v)
  return bends[j%tiles]+(bends[(j+1)%tiles]-bends[j%tiles])*(v-j)
}
// Keep the triangle and expression order identical between the tyre's
// centre and the four floor-normal samples. Rows already include stride.
function heightAt(left,right,top,bottom,a,b){
  const edge=a*heights[top+right]+b*heights[bottom+left]
  if(a+b<=1)return edge+heights[top+left]*(1-a-b)
  return (1-b)*heights[top+right]+(1-a)*heights[bottom+left]+(a+b-1)*heights[bottom+right]
}
export function elevation(x,z){
  const u=(wrap(x)+half)/cell,v=(wrap(z)+half)/cell
  const i=Math.floor(u),j=Math.floor(v)
  return heightAt(i%tiles,(i+1)%tiles,j%tiles*tiles,(j+1)%tiles*tiles,u-i,v-j)
}
// Four axle samples use the same x columns and z rows. Keep the exact
// triangle interpolation and wrapped expressions used by elevation().
export function axleHeights(x,z,halfWidth,front,rear,out){
  const u=(wrap(x-halfWidth)+half)/cell,v=(wrap(x+halfWidth)+half)/cell
  const i=Math.floor(u),j=Math.floor(v)
  const l=i%tiles,r=(i+1)%tiles,L=j%tiles,R=(j+1)%tiles
  const a=u-i,b=v-j
  const f=(wrap(z+front)+half)/cell,h=(wrap(z+rear)+half)/cell
  const fi=Math.floor(f),hi=Math.floor(h)
  const ft=fi%tiles*tiles,fb=(fi+1)%tiles*tiles,ht=hi%tiles*tiles,hb=(hi+1)%tiles*tiles
  out[0]=heightAt(l,r,ft,fb,a,f-fi)
  out[1]=heightAt(L,R,ft,fb,b,f-fi)
  out[2]=heightAt(l,r,ht,hb,a,h-hi)
  out[3]=heightAt(L,R,ht,hb,b,h-hi)
}
// The longitudinal pair share the centre column; the lateral pair share
// its row. One metre offsets still wrap independently at the world seam.
export function elevationGradient(x,z,out){
  const u=(wrap(x)+half)/cell,v=(wrap(z)+half)/cell
  const i=Math.floor(u),j=Math.floor(v)
  const left=i%tiles,right=(i+1)%tiles,top=j%tiles*tiles,bottom=(j+1)%tiles*tiles
  const xp=(wrap(x+1)+half)/cell,xm=(wrap(x-1)+half)/cell
  const zp=(wrap(z+1)+half)/cell,zm=(wrap(z-1)+half)/cell
  const ip=Math.floor(xp),im=Math.floor(xm),jp=Math.floor(zp),jm=Math.floor(zm)
  out.gx=.5*(heightAt(ip%tiles,(ip+1)%tiles,top,bottom,xp-ip,v-j)-
    heightAt(im%tiles,(im+1)%tiles,top,bottom,xm-im,v-j))
  out.gz=.5*(heightAt(left,right,jp%tiles*tiles,(jp+1)%tiles*tiles,u-i,zp-jp)-
    heightAt(left,right,jm%tiles*tiles,(jm+1)%tiles*tiles,u-i,zm-jm))
}
export function street(x,z){
  const phase=wrap(x+district)
  const dx=Math.abs(phase)<block*1.5?Math.min(Math.abs(phase-hairpin(z)),Math.abs(Math.abs(phase)-block)):
    Math.abs(x-block*Math.round(x/block))
  return Math.min(dx,Math.abs(z-block*Math.round(z/block)))
}

// On the two launch streets the buildings are solid below the windows.
// Every ramp and floor is shared by the road mesh, tyres and crash solver.
export const ramps=[
  {name:'Skyglass',x:480,z:54,w:15,d:34,h:5.35,base:0},
  {name:'Roofline',x:600,z:54,w:15,d:39,h:5.08,base:0},
  {name:'Lift',x:600,z:-28,w:29,d:17,h:2.26,base:8},
  {name:'Lift',x:600,z:-141,w:28,d:19,h:2.55,base:8},
  {name:'Sunrise',x:6,z:-58,w:8,d:33,h:5.7,base:0,dir:-1},
  {name:'Long jump',x:0,z:434,w:20,d:38,h:6.7,base:0},
  {name:'Moonshot',x:-480,z:293,w:15,d:23,h:4,base:0}
]
for(const ramp of ramps)ramp.base+=elevation(ramp.x,ramp.z)
export function rampLevel(r,z){
  const t=clamp(1-(r.dir??1)*wrap(z-r.z)/r.d,0,1)
  return r.base+r.h*t*(.14+.86*t)
}
export function rampGrade(r,z){
  const t=clamp(1-(r.dir??1)*wrap(z-r.z)/r.d,0,1)
  return -(r.dir??1)*r.h*(.14+1.72*t)/r.d
}
export const roofs=[
  {x:480,z:-8,w:42,d:72,h:8.5,kind:'atrium'},
  {x:480,z:-8,w:42,d:72,y:25,h:93,kind:'crown'},
  {x:480-15,z:-8,w:12,d:72,y:8.5,h:16.5,kind:'rib'},
  {x:480+15,z:-8,w:12,d:72,y:8.5,h:16.5,kind:'rib'},
  {x:600,z:0,stage:1,w:36,d:56,h:8,kind:'roof'},
  {x:600,z:-97,stage:2,w:35,d:88,h:8,kind:'roof'},
  {x:600,z:-208,stage:3,w:39,d:82,h:10,kind:'roof'}
]
export const glass=roofs.find(item=>item.kind==='atrium')
export const roofLane=roofs.find(item=>item.stage===1).x
const step=(id,title,zone,x,z,targetX,targetZ,help)=>({
  id,title,zone,x,z,targetX,targetZ,help,card:cityBoardFor(id),angle:0
})
export const meetSpots=[
  {id:'promenade',title:'Sunset Club Meet',zone:7,x:33,z:535,ink:0xff7c9f,accent:0xffbf76},
  {id:'marble',title:'Marble Arcade Meet',zone:3,x:-447,z:40,ink:0xffbb61,accent:0x9ffff0},
  // Set both forecourts back from the cross street. Their shared anchors
  // place the paving, display cars, lanterns and arrival in the same lot.
  {id:'orchids',title:'Orchid Garden Meet',zone:0,x:-386,z:-418,ink:0xce77ff,accent:0x62ffd7},
  {id:'lanterns',title:'Lantern Terrace Meet',zone:6,x:-483,z:558,ink:0xffa360,accent:0xf275bc},
  {id:'violet',title:'Violet Vigil Meet',zone:8,x:529,z:562,ink:0xad8fff,accent:0xffba70},
  {id:'solar-court',title:'Solar Court Meet',zone:4,x:-44,z:26,ink:0xffc277,accent:0x7dffe7,appendStreet:true},
  {id:'relay-yard',title:'Relay Yard Meet',zone:2,x:514,z:-636,ink:0xfd85ce,accent:0x80eafe,appendStreet:true}
]
const climbStep=g=>({...step(g.id,g.name,g.zone,g.x,g.z-g.dir*15,g.x-g.dir*entryGate.side,g.z+g.dir*entryGate.d,
  'Left portal for Downhill · Keep right to climb'),angle:g.dir>0?Math.PI:0,climb:g})
export const activities=[
  ...meetSpots.map(m=>step(m.id,m.title,m.zone,m.x,m.z+10,m.x,m.z,'Park by the lanterns · Meet nearby drivers')),
  step('rush','Rush Hour',4,240,212,240,-522,'Thread traffic on the east boulevard · Close passes refill nitro'),
  step('pulse','Pulse Run',4,120,265,120,208,'Cross the first pink gate heading north to start. Clear all 10 in 45 s; clean passes refill nitro.'),
  {...step('sunrise','Sunrise jump',4,6,-189,6,-58,'Drive south into the Helios rings'),angle:Math.PI},
  step('orbital','Orbital radar',4,0,127,0,-203,'Pass beneath the scanning eye at speed'),
  step('choir','Abyss Choir',1,0,-279,0,-340,'Follow the cyan notes to play the chord'),
  step('orrery','Sunken Observatory',1,-120,-651,-120,835,'Gold route · Climb through the flooded star dome'),
  step('rift','Pearl Trench',1,120,-621,120,840,'Rose route · Dive through the two drowned halls'),
  step('vault','Whalebone Vault',1,0,-684,0,770,'Head north through the rib arches · Surface at Tape Beach'),
  step('glass','Through the glass',5,480,225,480,54,'Aim north · Clear the window at 115–190 km/h'),
  step('roofs','Roof runner',5,600,225,600,54,'Line up the three rooftops · 120–180 km/h'),
  step('slalom','Signal slalom',2,480,-293,480,-345,'Cross gate 1 heading north to start. Clear all nine in order within 2 min.'),
  step('drift','Temple drift',3,-480,220,-480,148,'Slide through gold gates at 10° or more'),
  step('seeds','Moon garden',0,-480,-299,-480,-374,'Find three seeds under the giant orchids'),
  step('long','Sunset flight',7,0,666,0,434,'Keep the car straight through the landing'),
  step('lyra','Lantern run',6,-480,688,-480,293,'Clear seven lanterns and jump from the shrine'),
  step('keep','Drowned Court',8,480,707,480,bells[0],'Keep north through seven bells · Reach the far gate'),
  step('seals','Black sun',8,480,672,480,594,'Collect all four seals around the cathedral'),
  step('beam','Midnight radar',2,600,-301,600,-637,'Stay between the violet beams'),
  step('solstice','Solstice Square',2,840,-559,840,-793,'Follow the snow lights to the midnight star'),
  step('giant','Little Giant Wood',5,960,205,960,-69,'Race beneath the lantern mushrooms'),
  step('astral','Orrery Court',8,840,925,840,647,'Slip through the golden orbits'),
  step('deck','Prism Parking',5,386,251,386,220,'Cyan ramp north · Turn right twice · Pink ramp to the drift roof'),
  step('dawn','Dawn radar',3,-600,214,-600,-148,'Go flat out past the marble columns'),
  ...trails.map(t=>({...step(t.id,t.title,t.zone,t.x,t.z-6,t.flags[0].x,t.flags[0].z,
    'Run north through the pennants · Link crests for nitro'),trail:t})),
  ...climbs.filter(g=>g.pose<=16).map(climbStep),
  ...biomes.map(b=>({...step(b.id,b.title,b.zone,b.x,b.z+174,b.x,b.z+120,b.goal+' · Drive north through all three'),biome:b})),
  // New physical passes append after the published activity/film stops.
  ...climbs.filter(g=>g.pose>16).map(climbStep)
]
export const gates=[]
function gate(event,x,z,width=8){
  gates.push({event,x,z,width,index:gates.length,order:gates.filter(g=>g.event===event).length})
}
for(const a of activities)if(a.card==='radar')gate(a.id,a.targetX,a.targetZ,14)
const pulseStations=[208,159,116,75,27,-11,-58,-103,-147,-195]
const pulseOffsets=[0,-5,4,0,5,-4,4,-5,3,0]
for(let i=0;i<pulseStations.length;i++)gate('pulse',120+pulseOffsets[i],pulseStations[i],i===0?12:8.6)
for(let i=0;i<9;i++)gate('slalom',480+(i?i%2?5.7:-5.7:0),-345-41*i,8.9)
for(let i=0;i<3;i++)gate('drift',-480+[0,6,-6][i],148-118*i,19)
for(let i=0;i<5;i++)gate('choir',[0,4.7,0,-4.7,0][i],-340-73*i,11)
for(const [x,z] of [[-480,-374],[-600,-480],[-360,-579]])gate('seeds',x,z,14)
for(const [x,z] of [[480,594],[372,480],[480,365],[591,480]])gate('seals',x,z,14)
for(const z of [658,602,546,490,434,378,322])gate('lyra',-480+hairpin(z),z,23)
for(const z of bells)gate('keep',480,z,19)
for(const b of biomes)for(let i=1;i>=-1;i--)gate(b.id,b.x,b.z+i*block,21)
for(const a of activities)a.gates=gates.filter(g=>g.event===a.id)
export const eventById=Object.fromEntries(activities.map(a=>[a.id,a]))
export const category=id=>eventById[id]?.card||id
export const maxDriverCount=4
