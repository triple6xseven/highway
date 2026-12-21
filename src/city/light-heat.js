import {angle,clamp,elevation} from './atlas.js'
import {crossing} from './sprint.js'
import {echoDrive,lightStreets,nearest,sq} from './light-course.js'

export const fieldSize=10
export const echoNames=['Juno','Vox','Nyx','Echo','Sora','Iris','Chrome','Muse','Lumen']
export const challengeRange=48
export const maxCharge=9
export const captain=id=>id<4
export const slot=id=>({x:[-3,3,-7,7][id],z:-104,azimuth:0})
const ease=n=>n<=0?0:n>=1?1:n*n*(3-2*n)
const sqGap=(a,b)=>a&&b?sq(a,b):Infinity
const distance=(a,b)=>Math.sqrt(sq(a,b))
const runner=(id,point)=>({id,x:point.x,z:point.z,azimuth:point.azimuth||0,v:0,rank:1,charge:maxCharge,
  place:0,out:'',pair:null,from:{x:point.x,z:point.z},ready:0,born:false,pickups:0,wins:0,hit:Infinity})

export function challenger(heat,p){
  if(!p||p.pair||p.place||heat.phase!=='run'||p.ready>heat.elapsed)return
  let nearest,range=challengeRange**2
  for(const other of heat.cars){
    if(other===p||other.place||other.pair||other.ready>heat.elapsed||!other.born)continue
    const d=sqGap(p,other)
    if(d<=range){range=d;nearest=other}
  }
  return nearest
}

function increase(p){
  p.rank=Math.min(5,p.rank+1)
  p.pickups++
  p.charge=maxCharge
}

// Only the room authority advances rivals, duels and drop claims. A client
// sends input intent and its ordinary driving pose, never an elimination.
export class LightHeat {
  elapsed=0
  nextThink=0
  nextFight=0
  phase='run'
  cars=[]
  pairs=[]
  cells=[]
  ring={x:0,z:0,radius:914}
  finish=null
  alive=fieldSize
  revision=1
  constructor(mask,random=Math.random,bots=true){
    this.bots=bots
    this.mask=mask
    this.random=random
    this.center=nearest({x:(random()-.5)*480,z:(random()-.5)*480})
    for(let i=0;i<4;i++)if(mask&(1<<i))this.cars.push(runner(i,slot(i)))
    this.solo=!bots&&this.cars.length===1
    this.alive=bots?fieldSize:this.cars.length
    this.cells=[nearest({x:0,z:-240})]
    if(this.solo)this.cells.push(nearest({x:120,z:-360}),nearest({x:-120,z:-240}))
    for(let i=this.cells.length;i<7;i++)this.drop()
    if(!bots)return
    // The opening rival peels right at the first junction. Drivers can
    // either follow and honk or launch for the cell on the north road.
    const first=nearest({x:120,z:-120})
    for(let i=4;this.cars.length<fieldSize;i++){
      const target=i===4?first:this.cells[1+(i-5)%Math.max(1,this.cells.length-1)]??first
      const entry=i===4?{x:10,z:-122,azimuth:Math.PI*.5}:target.links[Math.floor(random()*target.links.length)]
      const p=runner(i,entry)
      p.next=target
      // Juno spawns along a street, not at a graph vertex. Her incoming
      // street still counts as a return when the first target changes.
      p.prev=i===4?nearest(entry):entry
      p.aim=target
      p.think=2
      p.born=true
      p.pace=20.7+random()*5.8
      p.azimuth=Math.atan2(target.x-p.x,p.z-target.z)
      this.cars.push(p)
    }
    // A shadow may share an initial road with another. Stagger the
    // opening rows, never start two pursuers in the same footprint.
    for(let i=0;i<this.cars.length;i++){
      const p=this.cars[i]
      if(captain(p.id))continue
      for(let j=0;j<i;j++)if(sq(this.cars[j],p)<36){
        p.x+=Math.sin(p.azimuth)*9
        p.z-=Math.cos(p.azimuth)*9
        j=-1
      }
    }
  }
  drop(){
    const nodes=lightStreets()
    let selected,best=-1
    for(let i=0;i<35;i++){
      const q=nodes[Math.floor(this.random()*nodes.length)]
      if(sq(q,this.ring)>(this.ring.radius-28)**2||this.cells.includes(q))continue
      if(!this.elapsed&&Math.abs(q.x)<=120&&Math.abs(q.z+180)<=210)continue
      let spacing=Infinity
      for(const d of this.cells)spacing=Math.min(spacing,sq(d,q))
      for(const p of this.cars)if(!p.place)spacing=Math.min(spacing,sq(p,q)*5)
      if(spacing>best){best=spacing;selected=q}
    }
    if(selected)this.cells.push(selected)
  }
  rival(id){return this.cars.find(c=>c.id===id)}
  // Prefer a junction that is a similar distance for both challengers.
  // Leave room inside the upcoming ring for the entire sprint.
  destination(contenders,final=false){
    const length=final?455:275+this.random()*230
    const ring=this.ring
    let best=-Infinity,goal
    for(const n of lightStreets()){
      if(sq(n,ring)>(ring.radius-(final?10:Math.min(125,ring.radius*.24)))**2)continue
      let near=Infinity,far=0
      for(const c of contenders){
        const d=distance(c,n)
        near=Math.min(near,d);far=Math.max(far,d)
      }
      const score=-Math.abs(.5*(near+far)-length)-1.4*(far-near)-4*Math.max(0,180-near)+this.random()*82
      if(score>best){best=score;goal=n}
    }
    return goal
  }
  challenge(id,ai=false){
    const a=this.rival(id),b=challenger(this,a)
    if(!b||!a.born||ai&&captain(b.id)&&this.elapsed<10)return false
    const target=this.destination([a,b])
    if(!target)return false
    const pair={a,b,target,until:this.elapsed+40}
    a.hit=b.hit=Infinity
    a.pair=b.pair=pair
    this.pairs.push(pair)
    this.revision++
    return true
  }
  eliminate(p,reason){
    if(p.place)return
    p.place=this.alive--
    p.out=reason
    this.revision++
  }
  final(){
    this.phase='dash'
    this.finish=this.destination(this.cars.filter(p=>!p.place),true)
    this.until=this.elapsed+53
    for(const p of this.cars){p.hit=Infinity;p.charge=maxCharge;p.pair=null}
    this.pairs.length=this.cells.length=0
    this.revision++
  }
  victory(p){
    for(const q of this.cars)if(p!==q&&!q.place)this.eliminate(q,'finish')
    p.place=1
    this.phase='done'
    this.revision++
  }
  collapse(){
    const t=this.elapsed,r=this.ring
    const first=ease((t-11)/35),second=ease((t-54)/37),last=ease((t-98)/36)
    const progress=.32*first+.38*second+.30*last
    r.x=this.center.x*progress
    r.z=this.center.z*progress
    r.radius=914-259*first-242*second-161*last
  }
  think(p){
    if(this.elapsed<p.think&&(p.aim!==p.next||sq(p,p.aim)>17**2))return
    p.think=this.elapsed+.78+this.random()*.4
    let best=Infinity,aim,rival
    for(const q of this.cars){
      if(p===q||q.place||q.pair)continue
      const d=sq(p,q)*(.91+.25*this.random())
      if(d<best){best=d;rival=q}
    }
    for(const n of this.cells){
      const d=sq(p,n)*(.39+p.rank*.28)
      if(d<best){best=d;aim=n}
    }
    // Score targets before projecting onto the street graph: losing rivals
    // need no route, and a winning pickup already is a graph node.
    if((!aim&&!rival)||sq(p,this.ring)>(this.ring.radius-60)**2)aim=nearest(this.ring)
    else if(!aim)aim=nearest(rival)
    if(aim===p.next&&sq(p,aim)<16**2)aim=p.next.links[Math.floor(this.random()*p.next.links.length)]
    p.aim=aim
  }
  advance(dt,observe){
    if(this.phase==='done')return
    this.elapsed+=dt
    const time=this.elapsed,final=this.phase==='dash'
    if(!final)this.collapse()
    let first=null,best=Infinity,closest=null,shortest=Infinity
    for(const p of this.cars){
      if(p.place)continue
      p.from.x=p.x;p.from.z=p.z
      const target=this.finish??p.pair?.target
      if(captain(p.id)){
        if(!observe(p,this))continue
      }else{
        if(!target)this.think(p)
        echoDrive(p,target??p.aim,dt,!!target||p.charge<maxCharge)
      }
      if(p.place)continue
      if(!final){
        const outside=distance(p,this.ring)-this.ring.radius
        p.charge=clamp(p.charge+dt*(outside>0?-1-Math.min(.72,outside/320):.62),0,maxCharge)
        if(!p.charge){this.eliminate(p,'storm');continue}
        if(p.airY==null||p.airY<4)for(let i=this.cells.length-1;i>=0;i--){
          if(crossing(p.from,p,this.cells[i],10)<0)continue
          this.cells.splice(i,1)
          increase(p)
          this.revision++
          break
        }
      }
      if(target){
        const fraction=crossing(p.from,p,target)
        if(fraction>=0&&!p.away&&(p.airY==null||p.airY<4)){
          const when=(p.last??time-dt)+(time-(p.last??time-dt))*fraction-(p.lag||0)
          p.hit=Math.min(p.hit,when)
        }
        if(final){
          if(p.hit<best){best=p.hit;first=p}
          const d=sq(p,target)
          if(d<shortest){shortest=d;closest=p}
        }
      }
      p.last=time
    }
    if(!final){
      for(let i=this.pairs.length-1;i>=0;i--){
        const pair=this.pairs[i],{a,b,target}=pair
        const seen=Math.min(a.hit,b.hit)
        if(!a.place&&!b.place&&time<seen+.16&&time<pair.until)continue
        const winner=a.place?b:b.place?a:a.hit!==b.hit?a.hit<b.hit?a:b:sq(a,target)<sq(b,target)?a:b
        const loser=winner===a?b:a
        this.eliminate(loser,'duel')
        if(!winner.place){
          winner.wins++
          increase(winner)
          winner.ready=time+3.8
        }
        a.pair=b.pair=null
        a.hit=b.hit=Infinity
        this.pairs.splice(i,1)
      }
    }
    // An unfilled humans-only grid becomes a storm time trial. A parked
    // solo entrant never receives a win for being the only car present.
    if(this.solo){
      const car=this.cars[0]
      if(car.place||time>=(final?this.until:90)){
        if(!car.place)this.eliminate(car,'timeout')
        this.phase='done'
        this.revision++
      }else if(final&&first)this.victory(first)
      else if(!final&&car.pickups>=3)this.final()
      return
    }
    if(this.alive<=1){
      const p=this.cars.find(p=>!p.place)
      if(p)this.victory(p)
      else this.phase='done'
      return
    }
    if(final){
      if(first&&time>=best+.16)this.victory(first)
      else if(time>this.until&&closest)this.victory(closest)
      return
    }
    const chase=this.bots?(time>=140||this.alive<=3):(time>=94||time>23&&this.cars.length>2&&this.alive===2)
    if(chase&&!this.pairs.some(q=>captain(q.a.id)||captain(q.b.id))){
      this.final()
      return
    }
    if(time>=this.nextThink){
      this.nextThink=time+.5
      for(let i=this.cells.length-1;i>=0;i--)if(sq(this.cells[i],this.ring)>(this.ring.radius-14)**2)this.cells.splice(i,1)
      if(this.cells.length<Math.ceil(this.ring.radius/144))this.drop()
    }
    if(this.bots&&time>=this.nextFight&&time<136){
      this.nextFight=time+.47
      if(time>6)for(const p of this.cars)if(!captain(p.id)&&!p.place&&!p.pair)this.challenge(p.id,true)
    }
  }
}

// Host checks each observed path against the last accepted pose and the
// session warp counter. A disconnected participant cannot win by timing out.
export function observeDriver(g,heat,p,now){
  const guest=p.id!==0
  const link=guest?g.match?.drivers.find(d=>d.remoteSeat===p.id):null
  const car=guest?link?.previous?.car:g.player
  const warp=guest?link?.previous?.warp:g.warps
  if(!car||guest&&now-link.lastReceived>2500){
    if(heat.elapsed>2.5)heat.eliminate(p,'left')
    return false
  }
  p.away=guest?link.away:g.match?.localAway
  if(!p.born){
    // A guest may already be driving past the grid when they tap Join.
    // Wait for their grid travel before adopting the heat's warp baseline.
    if((p.beforeGridWarp!=null&&warp<=p.beforeGridWarp)||distance(car,p)>35){
      if(heat.elapsed>2.5)heat.eliminate(p,'left')
      return false
    }
    p.warp=warp;p.born=true
  }
  const span=heat.elapsed-(p.stamp??0)
  if(car.ridge||car.prototype||warp!==p.warp||distance(car,p)>14+Math.min(.6,span)*155){
    heat.eliminate(p,'left')
    return false
  }
  if(!guest||p.packet!==link.previous){
    p.stamp=heat.elapsed
    p.packet=link?.previous
  }
  p.x=car.x;p.z=car.z
  p.airY=Math.abs(car.altitude-elevation(p.x,p.z))
  p.azimuth=angle(car.azimuth)
  p.lag=guest?clamp((link.lead||0)+.001*(now-link.lastReceived),0,.14):0
  return true
}
