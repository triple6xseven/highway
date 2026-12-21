import {block,clamp,elevation,ramps,street} from './atlas.js'
import {insideSolid} from './blocks.js'
import {contactsAt} from './street-plan.js'

// Last Light stays inside the central 1.92 km. Do not send an echo or a
// finish marker down a jump lane, through a tower, or across a bent road.
const edge=960,cols=1+2*edge/block
let roads,index
function clear(x,z){
  return street(x,z)<2&&!insideSolid(x,elevation(x,z)+.7,z,5)&&
    !ramps.some(r=>Math.abs(x-r.x)<r.w/2+3.6&&Math.abs(z-r.z-(r.dir??1)*r.d/2)<r.d/2+4)
}
function graph(){
  const nodes=[],byCell=new Array(cols*cols)
  for(let z=-edge;z<=edge;z+=block)for(let x=-edge;x<=edge;x+=block){
    if(!clear(x,z))continue
    const node={x,z,links:[],seen:false,id:nodes.length}
    const i=(z+edge)/block*cols+(x+edge)/block
    byCell[i]=node
    nodes.push(node)
    for(const to of [x>-edge&&byCell[i-1],byCell[i-cols]]){
      if(!to)continue
      const dx=(to.x-x)/block,dz=(to.z-z)/block
      let pass=true
      for(let d=5;d<block;d+=5)if(!clear(x+dx*d,z+dz*d)){pass=false;break}
      if(pass){to.links.push(node);node.links.push(to)}
    }
  }
  const start=byCell[(byCell.length-1)/2]
  const open=[start]
  start.seen=true
  for(const a of open)for(const b of a.links)if(!b.seen){
    open.push(b)
    b.seen=true
  }
  // Compact IDs are also used in network snapshots.
  for(let id=0;id<open.length;id++)open[id].id=id
  index=byCell
  return open
}
export function lightStreets(){return roads??=graph()}
export const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
export function nearest(p){
  const nodes=lightStreets()
  const col=Math.round(p.x/block)+edge/block,row=Math.round(p.z/block)+edge/block
  if(col>=0&&col<cols&&row>=0&&row<cols){
    const direct=index[row*cols+col]
    // Strictly inside the nearest grid square, a reachable junction beats
    // every other one on at least one axis. Keep the original BFS tie order
    // near the midlines (including floating-point ties), or for missing sites.
    if(direct?.seen&&Math.abs(p.x-direct.x)<block*.49&&Math.abs(p.z-direct.z)<block*.49)return direct
  }
  let node,best=Infinity
  for(const a of nodes){
    const d=sq(a,p)
    if(d<best){best=d;node=a}
  }
  return node
}

// Distances, not a single BFS parent: two equally short streets need not
// funnel every rival into the same turn. Goals recur across duelists. Keep
// at most 16 fixed-size fields and do no route search on a physics tick
// unless a car actually needs a new hop.
const fields=new Array(16)
function distances(from,to){
  const key=to.id%fields.length,field=fields[key]??={
    d:new Uint16Array(roads.length),queue:new Uint16Array(roads.length)
  }
  const {d,queue}=field
  if(field.goal!==to){
    field.goal=to;field.first=0;field.end=1
    d.fill(0);d[to.id]=1;queue[0]=to.id
  }
  // Expand only as far as this choice needs. Resume the same frontier for
  // a second car rather than flooding all 285 intersections for a local turn.
  let {first,end}=field
  while(first<end&&(!d[from.id]||d[queue[first]]<=d[from.id])){
    const node=roads[queue[first++]],depth=d[node.id]+1
    for(const other of node.links)if(!d[other.id]){
      d[other.id]=depth
      queue[end++]=other.id
    }
  }
  field.first=first;field.end=end
  return d
}
function nextHop(p,from,to,required){
  if(from===to)return from
  const d=distances(from,to),links=from.links,back=p.prev,depth=d[from.id]
  // Stable per driver/junction/goal, independent of how often the AI thinks.
  const bias=((p.id+1)*17+from.id*31+to.id)%links.length
  let best,score=Infinity
  for(let i=0;i<links.length;i++){
    const q=links[(i+bias)%links.length],cost=d[q.id]
    let rank
    if(cost<depth)rank=q===back?(required?1:3):0
    // A roaming echo may take two extra blocks instead of doubling back.
    // The alternate street must *itself* have a shortest exit that doesn't
    // come straight back here. Never detour a duel, final or storm escape.
    else if(!required&&q!==back&&cost===depth+1&&q.links.some(n=>n!==from&&d[n.id]===cost-1))rank=2
    else continue
    const weight=rank*8+(q===p.lastJunction?2:0)+(q===p.olderJunction?1:0)
    if(weight<score){score=weight;best=q}
  }
  return best??from
}
function entered(p,junction){
  p.olderJunction=p.lastJunction
  p.lastJunction=p.prev
  p.prev=junction
}
// Fast rivals use an open corner as a racing line. Test the arc once on
// approach, with room for the body, the lamp bases and the inside kerb.
// Arcs never skip a pickup or a required finish at this junction.
function cornerLine(p,next,exit){
  const ax=p.x-next.x,az=p.z-next.z
  const bx=(exit.x-next.x)*.45,bz=(exit.z-next.z)*.45
  for(let i=8;i<=40;i++){
    const t=i/48,s=1-t
    const x=next.x+ax*s*s+bx*t*t,z=next.z+az*s*s+bz*t*t
    const dist=street(x,z)
    if(dist<6.4)continue
    if(dist>14.2||insideSolid(x,elevation(x,z)+.7,z,1.96))return
    for(const o of contactsAt(x,z)){
      const radius=1.84+(o.radius??o.w)
      if((x-o.x)**2+(z-o.z)**2<radius*radius)return
    }
    for(const ramp of ramps)if(Math.abs(x-ramp.x)<ramp.w*.5+2&&
      Math.abs(z-ramp.z-(ramp.dir??1)*ramp.d*.5)<ramp.d*.5+2)return
  }
  return {ax,az,bx,bz,t:0,exit}
}
function bankTurn(p,target,dt,required){
  const c=p.cut,n=p.next
  const dx=c.bx*c.t-c.ax*(1-c.t),dz=c.bz*c.t-c.az*(1-c.t)
  // Integrate by arc length. Steering and speed stay continuous when the
  // next street takes over, regardless of the rendering frame rate.
  const limit=Math.min(p.pace+(p.rank-1)*1.95,24.8-4.9*Math.sin(Math.PI*c.t))
  p.v+=clamp(limit-p.v,-10*dt,dt*7.4)
  const t=c.t=Math.min(1,c.t+dt*p.v/(2*Math.hypot(dx,dz))),s=1-t
  p.x=n.x+c.ax*s*s+c.bx*t*t
  p.z=n.z+c.az*s*s+c.bz*t*t
  p.azimuth=Math.atan2(c.bx*t-c.ax*s,c.az*s-c.bz*t)
  if(t===1){
    entered(p,n)
    p.next=c.exit
    p.approach=target
    p.required=required
    p.then=nextHop(p,p.next,target,required)
    p.cut=p.checked=null
  }
}
export function echoDrive(p,target,dt,required=false){
  if(p.cut)return bankTurn(p,target,dt,required)
  const next=p.next
  const gap=Math.sqrt(sq(p,next))
  // Lead the turn across the intersection, coasting before the apex.
  // Commit to the exit before the braking point, even when a rival
  // changes streets at the last second. A planned U-turn gets its own
  // braking speed to stay inside the intersection.
  if((p.approach!==target||p.required!==required)&&(!p.then||gap>49||p.then===next)){
    p.approach=target
    p.required=required
    p.then=nextHop(p,next,target,required)
  }
  const dot=(p.then.x-next.x)*(next.x-p.prev.x)+(p.then.z-next.z)*(next.z-p.prev.z)
  const corner=p.then!==next&&dot<=0
  const reverse=corner&&p.then===p.prev
  if(corner&&dot===0&&next!==target&&gap<=55&&gap>=50&&p.checked!==next&&
     (p.pair||p.id%3===next.id%3)){
    p.checked=next
    p.cut=cornerLine(p,next,p.then)
    if(p.cut)return bankTurn(p,target,dt,required)
  }
  const exitSpeed=reverse?4.8:13
  if(gap<(reverse?2.5:corner?6.6:4)&&p.then!==next){
    p.checked=null
    p.turnaround=reverse
    entered(p,next)
    p.next=p.then
    p.then=nextHop(p,p.next,target,required)
  }
  const dx=p.next.x-p.x,dz=p.next.z-p.z
  const turn=Math.atan2(dx,-dz)-p.azimuth
  const error=Math.atan2(Math.sin(turn),Math.cos(turn))
  if(p.turnaround&&Math.abs(error)<.035)p.turnaround=false
  const slow=p.turnaround?4.8:Math.abs(error)>.55?7:
    corner||p.then===next?Math.sqrt(exitSpeed**2+21*Math.max(0,gap-9)):50
  const speed=Math.min(slow,p.pace+(p.rank-1)*1.95+(p.pair?2.45:0))
  p.v+=clamp(speed-p.v,-13*dt,dt*(6.9+p.rank*.75))
  const yawStep=dt*(p.turnaround?1.35:2.55)
  p.azimuth+=clamp(error,-yawStep,yawStep)
  if(Math.abs(p.azimuth)>Math.PI)p.azimuth-=Math.sign(p.azimuth)*Math.PI*2
  p.x+=dt*p.v*Math.sin(p.azimuth)
  p.z-=dt*p.v*Math.cos(p.azimuth)
}
