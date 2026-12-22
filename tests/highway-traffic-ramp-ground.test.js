import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {arcadeHeight as h,gravity} from '../src/arcade-track.js'
import {configureDrive} from '../src/physics/session.js'
import {ruleset,bodyRuleset,contactRuleset} from '../src/physics/version.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'

const dt=1/120
// Differentiate the authored profile analytically, independently of the
// runtime's short symmetric chord and its cached world launch frame.
const grade=s=>8.6*.018*Math.cos(.018*s-.6)+4.9*.033*Math.cos(.033*s+.7)-12*.0087*Math.sin(.0087*s)
function fixture(version=ruleset,seed=963,id=0,speed=21){
  const g=new Arcade(seed)
  if(version)assert(configureDrive(g,'sport',null,{},version))
  while(!g.ramps.some(r=>r.id===id)){
    g.player.s+=150;g.updateRamps()
  }
  const ramp=g.ramps.find(r=>r.id===id)
  const p=g.player
  p.s=ramp.s-40;p.x=ramp.x>0?-13.3:13.3;p.altitude=h(p.s)
  g.updateRamps()
  const c=g.traffic.find(c=>Math.abs(c.x-ramp.x)<.2)
  Object.assign(c,{v:speed,speed,x:ramp.x,s:ramp.s-ramp.length-1})
  const move=s=>{
    c.s=s-speed*dt
    // Keep an isolated, constant-pace stream for the altitude oracle.
    for(const peer of g.traffic)if(peer!==c&&peer.lane===c.lane)peer.s=s+70+10*(peer.id%5)
    g.step(dt)
    assert(Math.abs(c.s-s)<1e-8)
    return c.airY
  }
  return {g,c,ramp,move}
}

test('modern Arcade NPC leaves the lip tangentially and follows gravity in world space',()=>{
  let clear=0,landed=0
  for(const [id,v] of [[0,21],[1,32],[13,32],[4,14],[7,35]]){
    const {ramp:r,move}=fixture(ruleset,963,id,v)
    const vy=v*(grade(r.s)+r.height/r.length)
    for(let i=0;i<180;i++){
      const t=i/120,s=r.s+v*t
      const lift=move(s)
      const expected=Math.max(0,h(r.s)+r.height+vy*t-.5*gravity*t*t-h(s))
      assert(Math.abs(lift-expected)<.000032,`ramp ${id} at ${t}s: ${lift} vs ${expected}`)
      if(expected>.035)clear++
      if(i&&expected===0)landed++
    }
    const before=move(r.s-.001),at=move(r.s),after=move(r.s+.001)
    assert(Math.abs(before-at)<.0002&&Math.abs(after-at)<.0002)
    assert(Math.abs(after-at-(at-before))<.000002)
  }
  assert(clear>250&&landed>250)
})

test('slow and stationary NPCs do not get a scripted launch, adjacent lanes stay on their road',()=>{
  const {g,c,ramp:r,move}=fixture(ruleset,963,0,1.5)
  assert.equal(move(r.s-.5),r.height*(1-.5/r.length))
  assert.equal(move(r.s+1),0)
  c.v=c.speed=0;c.s=r.s+.01
  g.step(dt);assert.equal(c.airY,0)
  c.s=r.s;g.step(dt);assert.equal(c.airY,r.height)
  for(const peer of g.traffic)if(peer.lane!==c.lane&&Math.abs(peer.s-r.s)<40)assert.equal(peer.airY,0)
})

test('Classic and archived Body2/Contact2 preserve their old Arcade NPC arc exactly',()=>{
  for(const version of [null,bodyRuleset,contactRuleset]){
    const {ramp:r,c,move}=fixture(version)
    for(const past of [-7,-2,-.01,0,2,6,9,13,16,36]){
      const t=past/21
      const want=past<0?r.height*(1+past/r.length):Math.max(0,r.height+4.4*t-.5*gravity*t*t)
      assert.equal(move(r.s+past),past===-.01?r.height*(1+(c.s-r.s)/r.length):want)
      assert.equal(c.airPitch,past<0?.117:want?.11-.48*t:0)
    }
  }
})

test('a saved modern run recomputes the same airborne NPC pose, without a new checkpoint field',()=>{
  const g=new Arcade(721)
  assert(configureDrive(g,'sport'))
  const c=g.traffic[15],r=g.ramps[0]
  g.player.s=r.s-40;g.player.x=9.5;g.player.altitude=h(g.player.s)
  c.s=r.s-1
  for(let i=0;i<15;i++)g.step(dt)
  assert(c.airY>.5)
  const clone=restoreCheckpoint(checkpoint(g))?.race
  assert(clone)
  for(let i=0;i<180;i++){
    g.step(dt);clone.step(dt)
    assert.deepEqual(clone.traffic,g.traffic)
  }
})

test('Arcade contact uses the displayed NPC lift at a dip and a crest',()=>{
  for(const [id,v,time,newHit] of [[0,21,.375,true],[13,32,.60,false]]){
    for(const version of [bodyRuleset,ruleset]){
      const {g,c,ramp,move}=fixture(version,963,id,v)
      const station=ramp.s+v*time,p=g.player
      for(let d=-3;d<v*time;d+=v*dt)move(ramp.s+d)
      p.s=station-.8;p.altitude=h(p.s);p.x=ramp.x;p.v=6
      move(station)
      assert.equal(c.airY<1.2,version===ruleset?newHit:!newHit)
      assert.equal(p.hits,version===ruleset?+newHit:+!newHit)
    }
  }
})

test('braking to a halt just beyond a lip cannot cause a second takeoff when traffic moves again',()=>{
  const {g,c,ramp:r}=fixture()
  c.v=0;c.s=r.s+.04;c.airY=0
  for(let i=0;i<145;i++){
    g.step(dt)
    assert.equal(c.airY,0)
  }
  assert(c.v>4&&c.s>r.s+2)
})
