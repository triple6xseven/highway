// Fixed-step parity plus a paired timing of ONLY the wheel-contact owner.
// node tests/bench-city-wheel-curbs.mjs /path/to/old/checkout
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {City} from '../src/city/drive.js'
import {WheelContact,tyresNearCurb} from '../src/city/curbs.js'
import {ReplayTape} from '../src/replay/tape.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {setWeather} from '../src/conditions.js'
const {WheelContact:Previous}=await import(pathToFileURL(resolve(process.argv[2],'src/city/curbs.js')))
const dt=1/120,seconds=30,locations=['glass','orchids','solar-court','ridge1','promenade','cinder','roofs','orbital']
const routes=['clear','rain','cycle','mist'],cases=[Previous,WheelContact],frames=[]
let ticks=0,probes=0,omitted=0,loose=0,curb=0,checkpoints=0,metres=0
for(const [variant,style] of [[0,'sport'],[1,'noobies'],[2,'adrenaline'],[3,'pro']]){
  const sims=cases.map(W=>{const game=new City(912,variant,style);game.wheels=new W();return {game,film:new ReplayTape(),rewind:new DriveRewind()}})
  const last=sims[1].game.wheels,update=last.update
  last.update=function(game,ground,dt){
    const p=game.player,s=game.setup,grounded=!p.airborne&&!ground.structure&&!ground.ramp
    if(grounded){
      probes+=4
      if(!p.loose&&this.patches.every(v=>Object.is(v,0))&&!tyresNearCurb(p.x,p.z,s.wheelbase,s.track,s.frontWeight))omitted+=4
      if(p.loose)loose++
    }
    frames.push([p.x,p.z,p.azimuth,p.loose,p.airborne,ground.structure,ground.ramp,s,this.ready])
    update.call(this,game,ground,dt)
    if(p.kerbLift>0)curb++
  }
  for(const [slot,where] of locations.entries()){
    for(const {game} of sims){
      assert.ok(game.travel(where))
      if(slot===7)assert.ok(game.testRide(2))
      setWeather(game,routes[slot%routes.length])
    }
    for(let i=0;i<seconds/dt;i++){
      const n=slot*seconds/dt+i,cmd={throttle:.85,brake:0,steer:.2*Math.sin(n*dt*.61),nitro:n%1080<160}
      for(const {game,film,rewind} of sims){game.step(dt,cmd);film.tick(game,cmd);rewind.record(game)}
      const [a,b]=sims
      assert.deepEqual(b.game.player,a.game.player)
      assert.deepEqual(b.game.wheels.patches,a.game.wheels.patches)
      assert.equal(b.game.wheels.quiet,a.game.wheels.quiet)
      ticks++;metres+=Math.abs(b.game.player.v)*dt
    }
    const [a,b]=sims
    for(const key of ['data','stations','highlights'])assert.deepEqual(a.film[key],b.film[key])
    assert.deepEqual(a.rewind.data,b.rewind.data);assert.equal(a.game.streets.total,b.game.streets.total);checkpoints++
  }
}
function cycle(W){
  const wheels=new W(),p={dynamics:{heaveRate:0,deflection:0},v:10,mx:1,mz:9,vx:1,pitchRate:0,rollRate:0,altitude:0},
    ground={},g={player:p,time:0},t=performance.now()
  wheels.clear()
  for(let i=0;i<frames.length;i++){
    const [x,z,a,l,air,structure,ramp,s,ready]=frames[i]
    p.x=x;p.z=z;p.azimuth=a;p.loose=l;p.airborne=air
    ground.structure=structure;ground.ramp=ramp;g.setup=s;g.time+=dt
    if(!ready)wheels.clear()
    wheels.update(g,ground,dt)
  }
  return [performance.now()-t,p.altitude]
}
for(let i=0;i<6;i++)for(const W of cases)cycle(W)
const rows=[]
for(let i=0;i<21;i++){
  const a=i%2,row=[]
  row[a]=cycle(cases[a]);row[1-a]=cycle(cases[1-a]);assert.equal(row[0][1],row[1][1])
  rows.push(row.map(r=>r[0]))
}
const median=q=>q.toSorted((a,b)=>a-b)[Math.floor(q.length/2)]
console.log(JSON.stringify({ticks,metres,checkpoints,frames:frames.length,probes,omitted,loose,curb,
  medianMs:[0,1].map(n=>median(rows.map(r=>r[n]))),wins:rows.filter(r=>r[1]<r[0]).length,pairs:rows.length}))
