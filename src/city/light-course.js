import {block,clamp,elevation,ramps,street} from './atlas.js'
import {insideSolid} from './blocks.js'

// Last Light stays inside the central 1.92 km. Do not send an echo or a
// finish marker down a jump lane, through a tower, or across a bent road.
let roads
function clear(x,z){
  return street(x,z)<2&&!insideSolid(x,elevation(x,z)+.7,z,5)&&
    !ramps.some(r=>Math.abs(x-r.x)<r.w/2+3.6&&Math.abs(z-r.z-(r.dir??1)*r.d/2)<r.d/2+4)
}
function graph(){
  const nodes=[],byCell=new Map()
  for(let z=-960;z<=960;z+=block)for(let x=-960;x<=960;x+=block){
    if(!clear(x,z))continue
    const node={x,z,links:[],seen:false,id:nodes.length}
    byCell.set(z*3000+x,node)
    nodes.push(node)
    for(const to of [byCell.get(z*3000+x-block),byCell.get((z-block)*3000+x)]){
      if(!to)continue
      const dx=(to.x-x)/block,dz=(to.z-z)/block
      let pass=true
      for(let d=5;d<block;d+=5)if(!clear(x+dx*d,z+dz*d)){pass=false;break}
      if(pass){to.links.push(node);node.links.push(to)}
    }
  }
  const start=byCell.get(0)
  const open=[start]
  start.seen=true
  for(const a of open)for(const b of a.links)if(!b.seen){
    open.push(b)
    b.seen=true
  }
  // Compact IDs are also used in network snapshots.
  for(let id=0;id<open.length;id++)open[id].id=id
  return open
}
export function lightStreets(){return roads??=graph()}
export const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
export function nearest(p){
  let node,best=Infinity
  for(const a of lightStreets()){
    const d=sq(a,p)
    if(d<best){best=d;node=a}
  }
  return node
}

// A reverse breadth-first flood returns just the next junction. No path
// arrays per driver or searches in the render loop.
const queue=new Uint16Array(289),marks=new Uint16Array(289)
let epoch=0
function nextHop(from,to){
  if(from===to)return from
  if(++epoch===65535){epoch=1;marks.fill(0)}
  marks[to.id]=epoch
  queue[0]=to.id
  for(let s=0,n=1;s<n;s++){
    const junction=roads[queue[s]]
    for(const other of junction.links){
      if(other===from)return junction
      if(marks[other.id]===epoch)continue
      queue[n++]=other.id
      marks[other.id]=epoch
    }
  }
  return from
}
export function echoDrive(p,target,dt){
  const next=p.next
  const gap=Math.sqrt(sq(p,next))
  // Lead the turn across the intersection, coasting before the apex.
  // Commit to the exit before the braking point, even when a rival
  // changes streets at the last second. A planned U-turn gets its own
  // braking speed to stay inside the intersection.
  if(p.approach!==target&&(!p.then||gap>49||p.then===next)){
    p.approach=target
    p.then=nextHop(next,target)
  }
  const corner=p.then!==next&&p.prev&&
    (p.then.x-next.x)*(next.x-p.prev.x)+(p.then.z-next.z)*(next.z-p.prev.z)<=0
  const reverse=corner&&p.then===p.prev
  const exitSpeed=reverse?7:13
  if(gap<(reverse?2.5:corner?6.6:4)&&p.then!==next){
    p.prev=next
    p.next=p.then
    p.then=nextHop(p.next,target)
  }
  const dx=p.next.x-p.x,dz=p.next.z-p.z
  const turn=Math.atan2(dx,-dz)-p.azimuth
  const error=Math.atan2(Math.sin(turn),Math.cos(turn))
  const slow=Math.abs(error)>.55?7:
    corner||p.then===next?Math.sqrt(exitSpeed**2+21*Math.max(0,gap-9)):50
  const speed=Math.min(slow,p.pace+(p.rank-1)*1.95+(p.pair?2.45:0))
  p.v+=clamp(speed-p.v,-13*dt,dt*(6.9+p.rank*.75))
  p.azimuth+=clamp(error,-dt*2.55,dt*2.55)
  if(Math.abs(p.azimuth)>Math.PI)p.azimuth-=Math.sign(p.azimuth)*Math.PI*2
  p.x+=dt*p.v*Math.sin(p.azimuth)
  p.z-=dt*p.v*Math.cos(p.azimuth)
}
