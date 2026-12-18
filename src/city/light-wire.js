import {angle,wrap} from './atlas.js'
import {lightStreets} from './light-course.js'
import {fieldSize,captain,maxCharge} from './light-heat.js'

const reasons=['','duel','storm','left','finish','timeout']
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const tuple=(v,n)=>Array.isArray(v)&&v.length===n
const nd=(n,roads)=>integer(n,0,roads.length-1)
const tenth=n=>Math.round(n*10)
const cm=n=>Math.round(n*100)
export const validSeq=n=>integer(n,1,2147483647)
export function describe(heat){
  const {ring:r,elapsed:t}=heat
  return {
    t:tenth(t),r:[tenth(r.x),tenth(r.z),tenth(r.radius)],
    f:heat.finish?.id??-1,u:heat.until?tenth(heat.until):0,
    d:heat.cells.map(n=>n.id),
    c:heat.cars.map(p=>{
      const row=[p.id,p.rank,p.place,reasons.indexOf(p.out),tenth(p.charge),p.wins,p.pickups,tenth(p.ready)]
      if(!captain(p.id))row.push(tenth(p.x),tenth(p.z),cm(p.azimuth),tenth(p.v))
      return row
    }),
    b:heat.pairs.map(q=>[q.a.id,q.b.id,q.target.id,tenth(q.until)])
  }
}

// Rebuild graph references locally. Reject the entire snapshot if seats
// or pairs overlap, or if any packed value escapes the gameplay bounds.
export function readHeat(mask,phase,data,g,bots=true){
  const count=bots?fieldSize:(mask&1)+(mask>>1&1)+(mask>>2&1)+(mask>>3&1)
  const nodes=lightStreets()
  if(!data||!tuple(data.r,3)||!integer(data.t,0,2450)||!integer(data.u,0,2440)||
    !integer(data.r[0],-2400,2400)||!integer(data.r[1],-2400,2400)||!integer(data.r[2],2500,9150)||
    !tuple(data.c,count)||!Array.isArray(data.d)||data.d.length>7||
    !Array.isArray(data.b)||data.b.length>5||!integer(data.f,-1,nodes.length-1)||
    phase==='dash'&&data.f===-1||phase==='run'&&data.f!==-1)return
  const h={mask,phase,bots,solo:count===1,elapsed:data.t/10,until:data.u/10,
    ring:{x:data.r[0]/10,z:data.r[1]/10,radius:data.r[2]/10},
    cars:[],pairs:[],cells:[],alive:0,finish:nodes[data.f]??null}
  const indices=[]
  let members=0
  for(const a of data.c){
    if(!Array.isArray(a))return
    const id=a[0]
    if(!integer(id,0,12)||indices[id]||a.length!==(captain(id)?8:12)||
      !integer(a[1],1,5)||!integer(a[2],0,count)||!integer(a[3],0,reasons.length-1)||
      !integer(a[4],0,10*maxCharge)||!integer(a[5],0,fieldSize)||!integer(a[6],0,512)||!integer(a[7],0,2450))return
    const p={id,rank:a[1],place:a[2],out:reasons[a[3]],charge:a[4]/10,wins:a[5],pickups:a[6],
      ready:a[7]/10,born:true,x:0,z:0,pair:null}
    if(captain(id)){
      members|=1<<id
      const car=id===g.match.seat?g.player:g.match.drivers.find(d=>d.remoteSeat===id)?.remote
      if(car){p.x=car.x;p.z=car.z}
      else p.born=false
    }else{
      if(!integer(a[8],-10200,10200)||!integer(a[9],-10200,10200)||!integer(a[10],-315,315)||!integer(a[11],0,400))return
      p.x=a[8]/10;p.z=a[9]/10;p.azimuth=a[10]/100;p.v=a[11]/10
    }
    if(!p.place||p.place===1&&!p.out)h.alive++
    indices[id]=p
    h.cars.push(p)
  }
  if(members!==mask)return
  for(const d of data.d){
    if(!nd(d,nodes)||h.cells.includes(nodes[d]))return
    h.cells.push(nodes[d])
  }
  for(const b of data.b){
    if(!tuple(b,4)||!integer(b[0],0,12)||!integer(b[1],0,12)||b[0]===b[1]||
      !nd(b[2],nodes)||!integer(b[3],0,2440))return
    const a=indices[b[0]],other=indices[b[1]]
    if(!a||!other||a.pair||other.pair)return
    const pair={a,b:other,target:nodes[b[2]],until:b[3]/10}
    a.pair=other.pair=pair
    h.pairs.push(pair)
  }
  return h
}

// Low-rate packets describe only the current heat. Keep a separate render
// pose so smoothing never feeds a projected position back into judging.
export function smoothEchoes(arena,heat,g,dt,age){
  const mix=1-Math.exp(-dt*13)
  for(const p of heat.cars){
    if(captain(p.id)){
      const car=p.id===arena.seat?g.player:g.match?.drivers.find(d=>d.remoteSeat===p.id)?.remote
      if(car&&arena.guest){p.x=car.x;p.z=car.z}
      continue
    }
    if(p.place)continue
    const pose=arena.echoes[p.id]??={x:p.x,z:p.z,azimuth:p.azimuth}
    if(arena.guest){
      const vx=Math.sin(p.azimuth)*p.v,vz=-Math.cos(p.azimuth)*p.v
      const lead=Math.min(.235,age),step=age>.23?0:dt
      pose.x+=vx*step;pose.z+=vz*step
      pose.x+=mix*wrap(p.x+vx*lead-pose.x)
      pose.z+=mix*wrap(p.z+vz*lead-pose.z)
      pose.azimuth+=mix*angle(p.azimuth-pose.azimuth)
    }else{
      pose.x=p.x;pose.z=p.z;pose.azimuth=p.azimuth
    }
  }
}
