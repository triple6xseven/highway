import {block,district,elevation,hairpin,half,ramps,size,wrap} from './atlas.js'
import {solidsAt} from './blocks.js'
import {glasslineRoadGaps} from './glassline-roads.js'
import {basilicaGalleryGap} from './basilica-roads.js'

const side=size/block,nodes=side*side,epsilon=1e-5,clearance=1.35
const laneHalf=8.5,lyraMin=333,lyraMax=672,lyraStep=12
const lyraCentre=z=>hairpin(z)-district
const gaps=[...glasslineRoadGaps,basilicaGalleryGap]
const grid=v=>((Math.round((v+half)/block)%side)+side)%side
const node=([x,z])=>grid(x)+side*grid(z)
const point=i=>[i%side*block-half,Math.floor(i/side)*block-half]
const gap=(a,b)=>Math.hypot(wrap(b[0]-a[0]),wrap(b[1]-a[1]))
const same=(a,b)=>gap(a,b)<epsilon

// The route ends on public asphalt, 3.25 m toward the appropriate pull-in
// side of each street. The driver takes the last off-road leg manually;
// neither reaching this point nor following any route unlocks a field note.
const fieldEntries=Object.freeze({
  'dawn-dial':Object.freeze({x:-483.25,z:79.6,azimuth:-Math.PI/2}),
  'tape-bandstand':Object.freeze({x:67.5,z:723.25,azimuth:Math.PI}),
  'relay-commons':Object.freeze({x:548,z:-603.25,azimuth:0})
})
export function fieldNoteStreetEntry(site){
  return site?.fieldNote&&Object.hasOwn(fieldEntries,site.id)?fieldEntries[site.id]:null
}

// Every link is a single street segment (not a line through an interior).
// Sweep the same static collision boxes the City car uses; the authored
// ground-level gaps are authoritative even where scenery has no hitbox.
export function scenicStreetSegmentClear(a,b){
  const [x,z]=a,dx=wrap(b[0]-x),dz=wrap(b[1]-z)
  if(Math.abs(dx)>epsilon&&Math.abs(dz)>epsilon)return false
  const acrossX=Math.abs(dx)<epsilon,along=acrossX?z:x,across=acrossX?x:z
  const delta=acrossX?dz:dx,l=Math.min(0,delta),r=Math.max(0,delta)
  const overlaps=(start,end)=>end+clearance>l&&start-clearance<r
  const axis=acrossX?'z':'x'
  if(gaps.some(g=>g.axis===axis&&Math.abs(wrap(g.road-across))<epsilon&&
    overlaps(wrap((g.start+g.end)*.5-along)-(g.end-g.start)*.5,wrap((g.start+g.end)*.5-along)+(g.end-g.start)*.5)))return false
  // This bent avenue has a non-grid centreline. Don't substitute a straight
  // stroke through Lyra; only the separate curved attachment may use it.
  const mid=(lyraMin+lyraMax)*.5,extent=(lyraMax-lyraMin)*.5
  if(acrossX&&Math.abs(delta)>epsilon&&Math.abs(wrap(x+district))<epsilon&&
    overlaps(wrap(mid-z)-extent,wrap(mid-z)+extent))return false
  for(const ramp of ramps){
    const rcZ=ramp.z+(ramp.dir??1)*ramp.d*.5
    const other=wrap((acrossX?ramp.x:rcZ)-across),centre=wrap((acrossX?rcZ:ramp.x)-along)
    const hw=(acrossX?ramp.w:ramp.d)*.5,hd=(acrossX?ramp.d:ramp.w)*.5
    if(Math.abs(other)<hw+clearance&&overlaps(centre-hd,centre+hd))return false
  }
  const blocked=(solids)=>solids.some(b=>{
    const other=wrap((acrossX?b.x:b.z)-across),centre=wrap((acrossX?b.z:b.x)-along)
    const hw=(acrossX?b.w:b.d)*.5,hd=(acrossX?b.d:b.w)*.5
    if(Math.abs(other)>=hw+clearance||!overlaps(centre-hd,centre+hd))return false
    const lo=Math.max(l,centre-hd-clearance),hi=Math.min(r,centre+hd+clearance)
    const height=at=>acrossX?elevation(x,z+at):elevation(x+at,z)
    const h0=height(lo),h1=height(hi),hm=height((lo+hi)*.5)
    return Math.min(h0,h1,hm)<b.top-.035&&Math.max(h0,h1,hm)+1.4>b.y
  })
  return !blocked(solidsAt(x,z))&&!blocked(solidsAt(x+dx*.5,z+dz*.5))&&!blocked(solidsAt(b[0],b[1]))
}

// This is an attachment from the actual switchback to a crossing avenue,
// not a new grid street or an across-lot shortcut. The overlay and the next
// waypoint preserve the sampled centreline. Check all of each small chord,
// including ends: even an authored centreline can acquire a later obstacle.
function lyraLaneClear(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)))
  const margin=clearance+.5
  for(let i=0;i<=steps;i++){
    const x=a[0]+dx*i/steps,z=a[1]+dz*i/steps,y=elevation(x,z)
    if(Math.abs(x-lyraCentre(z))>laneHalf||ramps.some(r=>{
      const d=(r.dir??1)*(z-r.z)
      return d>=-margin&&d<=r.d+margin&&Math.abs(x-r.x)<r.w*.5+margin
    })||solidsAt(x,z).some(b=>Math.abs(wrap(x-b.x))<b.w*.5+margin&&
      Math.abs(wrap(z-b.z))<b.d*.5+margin&&y<b.top-.035&&y+1.4>b.y))return false
  }
  return true
}

function lyraLinks(pos){
  const [x,z]=pos
  if(z<lyraMin||z>lyraMax)return null
  const onLane=[lyraCentre(z),z]
  if(Math.abs(x-onLane[0])>laneHalf||!lyraLaneClear(pos,onLane))return null
  const ends=[]
  for(const joinZ of new Set([Math.floor(z/block)*block,Math.ceil(z/block)*block])){
    // The north straight at z=240 would cross the Moonshot jump ramp.
    if(joinZ<lyraMin)continue
    const count=Math.ceil(Math.abs(joinZ-z)/lyraStep),path=[pos,onLane]
    let last=onLane,cost=gap(pos,onLane),clear=true
    for(let i=1;i<=count;i++){
      const at=z+(joinZ-z)*i/count,next=[lyraCentre(at),at]
      if(!lyraLaneClear(last,next)){clear=false;break}
      cost+=gap(last,next)
      path.push(next)
      last=next
    }
    if(!clear)continue
    for(const cross of new Set([Math.floor(last[0]/block)*block,Math.ceil(last[0]/block)*block])){
      const end=[cross,joinZ]
      if(scenicStreetSegmentClear(last,end))ends.push({id:node(end),path:[...path,end],cost:cost+gap(last,end)})
    }
  }
  return ends.length?{pos,ends}:null
}

// Attach only to a public asphalt corridor. Snapping a player on a roof,
// inside a lot or away from a street would recreate the old wall compass.
function streetLinks(p){
  if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))return []
  if(p.ridge||p.prototype||p.airborne||Number.isFinite(p.altitude)&&Math.abs(p.altitude-elevation(p.x,p.z))>1.2)return []
  const x=wrap(p.x),z=wrap(p.z),pos=[x,z],links=[]
  for(const vertical of [true,false]){
    const cross=vertical?x:z,along=vertical?z:x,road=wrap(Math.round(cross/block)*block)
    if(Math.abs(wrap(road-cross))>laneHalf)continue
    const at=v=>vertical?[road,wrap(v)]:[wrap(v),road]
    const snap=at(along)
    if(!scenicStreetSegmentClear(pos,snap))continue
    const first=Math.floor(along/block)*block,ends=[]
    // Include both directions when exactly at an intersection.
    for(const offset of [0,block]){
      const end=at(first+offset)
      if(scenicStreetSegmentClear(snap,end))ends.push({id:node(end),path:[pos,snap,end],cost:gap(pos,snap)+gap(snap,end)})
    }
    links.push({pos,snap,road,vertical,ends})
  }
  const lyra=lyraLinks(pos)
  if(lyra)links.push(lyra)
  return links
}

function simplify(points){
  const reduced=[]
  for(const p of points){
    const b=reduced.at(-1),a=reduced.at(-2)
    if(b&&same(b,p))continue
    if(a){
      const dx=wrap(b[0]-a[0]),dz=wrap(b[1]-a[1]),ex=wrap(p[0]-b[0]),ez=wrap(p[1]-b[1])
      if((!dx&&!ex&&dz*ez>0||!dz&&!ez&&dx*ex>0)&&Math.abs(dx+ex)+Math.abs(dz+ez)<half){
        reduced[reduced.length-1]=p
        continue
      }
    }
    reduced.push(p)
  }
  return reduced
}

// Full intersection-to-intersection links depend only on this build's static
// street layout. Compute each direction on first demand (0 unknown, 1 blocked,
// 2 clear); never cache a driver's short snap, a bent lane or a destination.
const gridLinks=new Uint8Array(nodes*4)
export function planScenicStreetRoute(from,entry){
  const start=streetLinks(from),end=streetLinks(entry)
  if(!start.length||!end.length)return null
  if(same(start[0].pos,end[0].pos))return [end[0].pos]
  let best=Infinity,route=null
  // If both poses are on the same road, don't drive to an intersection
  // and back just to approach a vista inside this block.
  for(const a of start)for(const b of end){
    if(!a.snap||!b.snap)continue
    const cost=gap(a.pos,a.snap)+gap(a.snap,b.snap)+gap(b.snap,b.pos)
    if(a.vertical===b.vertical&&a.road===b.road&&cost<=block&&cost<best&&scenicStreetSegmentClear(a.snap,b.snap)){
      best=cost;route=[a.pos,a.snap,b.snap,b.pos]
    }
  }
  const dist=new Float64Array(nodes).fill(Infinity),prev=new Int16Array(nodes).fill(-1)
  const closed=new Uint8Array(nodes),roots=new Array(nodes)
  for(const a of start)for(const link of a.ends)if(link.cost<dist[link.id]){
    dist[link.id]=link.cost;roots[link.id]=link
  }
  const exits=new Map()
  for(const b of end)for(const link of b.ends){
    if((exits.get(link.id)?.cost??Infinity)>link.cost)exits.set(link.id,link)
  }
  // Bounded 18×18 intersection search, run only on the explicit map click.
  let finish=-1
  for(;;){
    let next=-1,min=best
    for(let i=0;i<nodes;i++)if(!closed[i]&&dist[i]<min){next=i;min=dist[i]}
    if(next<0)break
    closed[next]=1
    const exit=exits.get(next)
    if(exit&&min+exit.cost<best){best=min+exit.cost;finish=next}
    const col=next%side,rowStart=next-col,cost=min+block
    // Keep the search and tie order west/east/north/south, including across
    // a seam. A warm link needs no coordinate arrays or collision queries.
    for(let d=0;d<4;d++){
      const at=d===0?rowStart+(col+side-1)%side:d===1?rowStart+(col+1)%side:
        d===2?(next+nodes-side)%nodes:(next+side)%nodes
      if(closed[at]||cost>=Math.min(best,dist[at]))continue
      const key=next*4+d,link=gridLinks[key]||(gridLinks[key]=scenicStreetSegmentClear(point(next),point(at))?2:1)
      if(link===2){dist[at]=cost;prev[at]=next}
    }
  }
  if(finish>=0){
    const spine=[]
    let i=finish
    for(;prev[i]>=0;i=prev[i])spine.push(point(i))
    spine.push(point(i));spine.reverse()
    route=[...roots[i].path,...spine,...exits.get(finish).path.slice().reverse()]
  }
  return route?simplify(route):null
}

export function scenicRouteSvg(points){
  let line=''
  const draw=(x,z,X,Z)=>{line+=`M${x+half} ${z+half}L${X+half} ${Z+half}`}
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i],endX=x+wrap(X-x),endZ=z+wrap(Z-z)
    // Split a wrapped edge at the chart border instead of drawing across it.
    if(endX>=half){draw(x,z,half,z);if(X>-half)draw(-half,z,X,Z)}
    else if(endX< -half){draw(x,z,-half,z);draw(half,z,X,Z)}
    else if(endZ>=half){draw(x,z,x,half);if(Z>-half)draw(x,-half,X,Z)}
    else if(endZ< -half){draw(x,z,x,-half);draw(x,half,X,Z)}
    else draw(x,z,X,Z)
  }
  return line
}

const onLyraCentre=([x,z])=>z>=lyraMin&&z<=Math.ceil(lyraMax/block)*block&&Math.abs(x-lyraCentre(z))<epsilon
const lyraLeg=(a,b)=>a[1]!==b[1]&&onLyraCentre(a)&&onLyraCentre(b)

export class ScenicStreetGuide{
  next=1
  constructor(view,points,warps){this.view=view;this.points=points;this.warps=warps}
  get target(){return this.points[Math.min(this.next,this.points.length-1)]}
  get x(){return this.target[0]}
  get z(){return this.target[1]}
  get arrivalRadius(){return this.view.fieldNote?5:11}
  get groundArrival(){return !!this.view.fieldNote}
  get instruction(){
    const {points,next}=this,a=points[next-1],b=points[next],c=points[next+1]
    if(this.view.fieldNote&&(!c||next===points.length-2&&gap(b,c)<=laneHalf))return 'Roadside approach'
    if(!a||!c)return 'Vista entry'
    const onGrid=v=>Math.abs(v-block*Math.round(v/block))<epsilon
    if(next===1&&!onGrid(a[0])&&!onGrid(a[1])&&gap(a,b)<=laneHalf+epsilon&&
      (onGrid(b[0])||onGrid(b[1])||a[1]===b[1]&&onLyraCentre(b)))return 'Join the marked lane'
    if(lyraLeg(a,b)&&lyraLeg(b,c))return 'Follow the switchback'
    const turn=wrap(b[0]-a[0])*wrap(c[1]-b[1])-wrap(b[1]-a[1])*wrap(c[0]-b[0])
    return Math.abs(turn)<epsilon?'Follow the street':turn>0?'Turn right at junction':'Turn left at junction'
  }
  update({x,z,altitude,ridge,prototype,airborne},warps){
    if(ridge||prototype||warps!==this.warps)return 'cancelled'
    if(airborne)return 'following'
    const {points}=this,last=points.length-1
    let b=this.target
    while(this.next<last&&Math.hypot(wrap(x-b[0]),wrap(z-b[1]))<8)b=points[++this.next]
    if(this.next>=last&&Math.hypot(wrap(x-b[0]),wrap(z-b[1]))<this.arrivalRadius&&
      (!this.groundArrival||Number.isFinite(altitude)&&Math.abs(altitude-elevation(x,z))<1.2))return 'arrived'
    const a=points[this.next-1],dx=wrap(b[0]-a[0]),dz=wrap(b[1]-a[1])
    const px=wrap(x-a[0]),pz=wrap(z-a[1]),len=dx*dx+dz*dz
    const f=len?Math.max(0,Math.min(1,(px*dx+pz*dz)/len)):0
    return Math.hypot(px-dx*f,pz-dz*f)>17?'off-route':'following'
  }
}
