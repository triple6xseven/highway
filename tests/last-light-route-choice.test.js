import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {street,elevation} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {echoDrive,nearest} from '../src/city/light-course.js'

const node=(x,z)=>nearest({x,z}),delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const aim=node(0,-120),junction=node(120,-120)
const car=(id=4)=>({id,rank:1,v:15,pace:24,next:junction,prev:aim,x:58,z:-120,azimuth:Math.PI/2})

test('free hunters take a genuine loop; a required destination directly behind stays reachable without spinning',()=>{
  const free=car(),race=car()
  for(const [p,strict] of [[free,false],[race,true]])echoDrive(p,aim,1/30,strict)
  assert.notEqual(free.then,aim)
  assert.ok(junction.links.includes(free.then))
  assert.equal(race.then,aim)
  let turned=0,reached=false,slow=false,completed=false
  for(let i=0;i<30*18;i++){
    const a=race.azimuth,last=race.turnaround
    echoDrive(race,aim,1/30,true)
    const yaw=Math.abs(delta(race.azimuth,a))*30
    assert.ok(yaw<=2.55+1e-8)
    if(race.turnaround||last){
      assert.ok(yaw<=1.35+1e-8)
      slow||=race.v<=5
      turned+=yaw/30
    }
    completed||=last&&!race.turnaround
    assert.ok(street(race.x,race.z)<10.5)
    assert.ok(!insideSolid(race.x,elevation(race.x,race.z)+.7,race.z,1.7))
    if(Math.hypot(race.x-aim.x,race.z-aim.z)<10){reached=true;break}
  }
  assert.ok(turned>2.9&&slow&&completed&&reached)
})

test('different drivers split equally short routes without a per-tick random draw',()=>{
  const forks=[],target=node(240,0)
  for(const id of [4,5,6,7,8,9]){
    const p=car(id)
    echoDrive(p,target,1/30,true)
    assert.ok(p.then.links.includes(target))
    const q=car(id);echoDrive(q,target,1/30,true)
    assert.equal(q.then,p.then)
    forks.push(p.then)
  }
  assert.ok(new Set(forks).size>1)
})

test('solo City Last Light still offers Juno from the starting slot, then she peels off rather than doubling back',()=>{
  const g=new City(1,1,'sport'),a=g.arena
  let seed=10
  a.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  assert.ok(a.enter(g,true,true))
  const j=a.field.rival(4)
  assert.deepEqual([j.x,j.z],[10,-122])
  assert.equal(j.next,junction)
  assert.equal(j.azimuth,Math.atan2(110,-2))
  for(let i=0;i<8;i++)g.step(1/120,{})
  assert.equal(a.nearby().id,j.id)
  for(let i=0;i<120*12&&j.next===junction;i++)g.step(1/120,{})
  assert.ok(junction.links.includes(j.next))
  assert.notEqual(j.next,aim)
})
