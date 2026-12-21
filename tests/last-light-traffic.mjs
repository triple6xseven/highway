// Fixed 30 Hz full rounds with a parked player. Run from a checkout or
// point at a second checkout to compare its *own* rules (no patched RNG).
// node tests/last-light-traffic.mjs [checkout=.] [seedCount=24]
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const root=resolve(process.argv[2]??'.'),count=Number(process.argv[3]??24),dt=1/30
const city=name=>import(pathToFileURL(resolve(root,'src/city',name+'.js')).href)
const {LightHeat}=await city('light-heat'),{nearest}=await city('light-course')
const {street,elevation}=await city('atlas'),{insideSolid}=await city('blocks')
const roll={seeds:count,steps:0,turns:0,returns:0,roamReturns:0,firstJunoReturns:0,repeated4:0,
  streetsAcrossRounds:0,roadSamples:0,maxJunctionInterval:0,maxYaw:0,maxUturnYaw:0,
  duelsFinished:0,duelsTimedOut:0,finalsTimedOut:0,winners:0}
for(let seed=1;seed<=count;seed++){
  let s=seed
  const h=new LightHeat(1,()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
  const streets=new Set(),cars=h.cars.slice(1).map(p=>({p,history:[],since:0}))
  for(let n=0;n<230*30&&h.phase!=='done';n++){
    roll.steps++
    const pairs=h.pairs.slice(),phase=h.phase
    for(const c of cars){
      const p=c.p
      c.live=!p.place;c.azimuth=p.azimuth;c.maneuver=p.turnaround
      c.prev=p.prev;c.next=p.next;c.roam=!p.pair&&phase==='run'
    }
    h.advance(dt,p=>p.born=true)
    for(const pair of pairs)if(!h.pairs.includes(pair)){
      roll.duelsFinished++
      assert.ok(h.elapsed<=pair.until+dt+.001)
      if(h.elapsed>=pair.until)roll.duelsTimedOut++
    }
    if(phase==='dash'&&h.phase==='done'&&h.elapsed>h.until)roll.finalsTimedOut++
    for(const c of cars){
      if(!c.live)continue
      const {p,history}=c
      const turn=p.azimuth-c.azimuth,yaw=Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))/dt
      roll.maxYaw=Math.max(roll.maxYaw,yaw)
      if(c.maneuver||p.turnaround)roll.maxUturnYaw=Math.max(roll.maxUturnYaw,yaw)
      if(p.next!==c.next){
        roll.turns++
        assert.ok(c.next.links.includes(p.next))
        // Older Juno stored her mid-block starting pose as a predecessor.
        if(p.next===(c.prev.id==null?nearest(c.prev):c.prev)){
          roll.returns++
          if(c.roam)roll.roamReturns++
          if(p.id===4&&!history.length)roll.firstJunoReturns++
        }
        const key=Math.min(c.next.id,p.next.id)*512+Math.max(c.next.id,p.next.id)
        if(history.includes(key))roll.repeated4++
        if(history.length===4)history.shift()
        history.push(key);streets.add(key);c.since=h.elapsed
      }
      roll.maxJunctionInterval=Math.max(roll.maxJunctionInterval,h.elapsed-c.since)
      if(n%3===0){
        roll.roadSamples++
        assert.ok(street(p.x,p.z)<(p.cut?14.3:10.5))
        assert.ok(!insideSolid(p.x,elevation(p.x,p.z)+.7,p.z,1.7))
      }
    }
  }
  assert.equal(h.phase,'done')
  assert.equal(h.cars.filter(p=>p.place===1).length,1)
  assert.equal(new Set(h.cars.map(p=>p.place)).size,h.cars.length)
  roll.winners++
  roll.streetsAcrossRounds+=streets.size
}
console.log(JSON.stringify(roll,null,2))
