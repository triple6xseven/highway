/** Unmodified original City controls/entry/ticks. Capture only observations;
 * no pose injection, no fake travel, no replacement solver. */
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [repo,sourcePins,output]=process.argv.slice(2)
const pins=JSON.parse(fs.readFileSync(sourcePins))
for(const [p,,hash] of pins.rows)assert.equal(createHash('sha256').update(fs.readFileSync(path.join(repo,p))).digest('hex'),hash,p)
const source=p=>import(pathToFileURL(path.resolve(repo,p)).href)
const {City}=await source('src/city/drive.js')
const {street,elevation,ramps}=await source('src/city/atlas.js')
const {insideSolid}=await source('src/city/blocks.js')
const {contactsAt}=await source('src/city/street-plan.js')
const obs=g=>({point:{x:g.player.x,z:g.player.z},azimuth:g.player.azimuth,altitude:g.player.altitude,groundHeight:elevation(g.player.x,g.player.z),warp:g.warps,ridge:!!g.player.ridge,prototype:!!g.player.prototype,away:false})
const snapshot=h=>({phase:h.phase,elapsed:h.elapsed,alive:h.alive,revision:h.revision,ringX:h.ring.x,ringZ:h.ring.z,radius:h.ring.radius,finish:h.finish?.id??null,cells:h.cells.map(q=>q.id),cars:h.cars.map(p=>({id:p.id,x:p.x,z:p.z,azimuth:p.azimuth,v:p.v,charge:p.charge,rank:p.rank,place:p.place,pickups:p.pickups,wins:p.wins,out:p.out,pairTarget:p.pair?.target?.id??null}))})
const trials=[]
for(const bots of [false,true]){
 const g=new City(123,31,'sport'),l=g.arena
 let rng=123;l.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
 const before=obs(g)
 assert(l.enter(g,true,bots));assert(!l.enter(g,true,bots));const entry=obs(g)
 assert.equal(entry.warp,before.warp+1);assert.deepEqual(entry.point,{x:-3,z:-104})
 const rows=[]
 for(let i=1;i<=1152;i++){
  const honk=i===241&&bots
  if(honk){const count=l.heat.pairs.length;l.honk(0);assert.equal(l.heat.pairs.length,count+1)}
  const observation=obs(g),beforeHeat=l.heat.elapsed,beforePicks=l.mine.pickups,
    rivalPrior=l.heat.cars.map(p=>({x:p.x,z:p.z,checked:p.checked?.id}))
  g.step(1/120,{throttle:1,brake:0,steer:0,nitro:0,handbrake:0})
  const after=obs(g),stepped=l.heat.elapsed!==beforeHeat
  assert.equal(stepped,i%4===0)
  if(stepped){assert.equal(l.mine.x,observation.point.x);assert.equal(l.mine.z,observation.point.z)}
  const sites=[]
  for(const [j,p] of l.heat.cars.entries()){
   if(p.id<4||!p.checked||p.checked.id===rivalPrior[j].checked)continue
   // The actual source created a checked junction this very heat tick; use
   // the actual pre-step rival pose and actual checked/exit IDs to reproduce
   // only the source geometry probes it requested. No change to source code.
   assert(stepped&&p.then)
   const n=p.checked,e=p.then,ax=rivalPrior[j].x-n.x,az=rivalPrior[j].z-n.z,bx=(e.x-n.x)*.45,bz=(e.z-n.z)*.45
   let accepted=true
   for(let k=8;k<=40;k++){
    const t=k/48,s=1-t,x=n.x+ax*s*s+bx*t*t,z=n.z+az*s*s+bz*t*t,d=street(x,z)
    const solid=d>=6.4&&d<=14.2&&insideSolid(x,elevation(x,z)+.7,z,1.96)
    const prop=d>=6.4&&d<=14.2&&!solid&&contactsAt(x,z).some(o=>{const radius=1.84+(o.radius??o.w);return (x-o.x)**2+(z-o.z)**2<radius*radius})
    const ramp=d>=6.4&&d<=14.2&&!solid&&!prop&&ramps.some(r=>Math.abs(x-r.x)<r.w*.5+2&&Math.abs(z-r.z-(r.dir??1)*r.d*.5)<r.d*.5+2)
    sites.push({id:p.id,x,z,site:{streetDistance:d,insideSolid:!!solid,propBlocked:!!prop,rampBlocked:!!ramp}})
    if(d>=6.4&&(d>14.2||solid||prop||ramp)){accepted=false;break}
   }
   assert.equal(!!p.cut,accepted)
  }
  assert.equal(g.surface.overdrive,l.rank>1?(l.rank-1)*.063:0)
  const refill=l.mine.pickups>beforePicks ? .55 : 0
  // Refill is the original .55 command, not the physical tank delta
  // (the actual tank is already full for these two source-control runs).
  rows.push({observation,after,honk,sites,rank:l.rank,overdrive:g.surface.overdrive,refill,active:l.active,readout:stepped?snapshot(l.heat):null})
 }
 assert.equal(rows.filter(r=>r.readout).length,288)
 assert(rows.some(r=>r.rank===2&&r.refill===.55))
 assert.equal(rows.flatMap(r=>r.sites).length,bots?99:0)
 const final=obs(g);l.leave(g);assert.deepEqual(obs(g),final);assert(!l.active)
 trials.push({seed:123,bots,before,entry,rows,final})
}
fs.writeFileSync(output,JSON.stringify({trials}),{flag:'wx'})
console.log('ACTUAL_SOURCE_LIGHT_MOTION_CAPTURE ticks=2304 actualHeatSteps=576 realArcGeometryProbes=99 noPoseInjection=true noNativeRuntime=true')
