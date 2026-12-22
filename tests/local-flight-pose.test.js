import test from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {Arcade} from '../src/arcade.js'
import {arcadeHeight} from '../src/arcade-track.js'
import {configureDrive} from '../src/physics/session.js'
import {LocalFlightPose} from '../src/local-flight-pose.js'
import {TickClock,stepSeconds,axleRuleset} from '../src/physics/version.js'
import {Pacer} from '../src/graphics.js'

function flight(){
  return {time:.5,warps:0,hits:0,player:{airborne:true,flight:.25,airY:2,airPitch:.13,hits:0,landings:0}}
}
function next(game,rise,pitch){
  game.time+=stepSeconds
  game.player.flight+=stepSeconds
  game.player.airY+=rise
  game.player.airPitch+=pitch
}

test('the local display uses only a fraction of a verified fixed step without moving physics',()=>{
  const pose=new LocalFlightPose(),game=flight()
  pose.previous(game)
  next(game,.08,.008)
  const frozen=JSON.stringify(game)
  const quarter=pose.sample(game,.25)
  assert(Math.abs(quarter.rise-.02)<1e-9)
  assert(Math.abs(quarter.pitch-.002)<1e-9)
  assert.equal(pose.sample(game,0).rise,0)
  assert.equal(pose.sample(game,0).pitch,0)
  assert.equal(pose.sample(game,1.02).rise,0)
  assert.equal(JSON.stringify(game),frozen)
})

test('camera pose is not predicted on takeoff, ramp contact, landing, impact, player replacement or warp',()=>{
  const changes=[
    g=>{g.player.airborne=false},
    g=>{g.player.airborne=true;g.player.flight=stepSeconds},
    g=>{g.player.landings++},
    g=>{g.player.hits++},
    g=>{g.hits++},
    g=>{g.warps++},
    g=>{g.time+=stepSeconds},
    g=>{g.player.flight=NaN},
    g=>{g.player={...g.player}},
    g=>{g.course={}}
  ]
  for(const change of changes){
    const pose=new LocalFlightPose(),game=flight()
    pose.previous(game)
    next(game,.08,.008)
    change(game)
    assert.deepEqual(pose.sample(game,.95),{rise:0,pitch:0},String(change))
  }
  const pose=new LocalFlightPose(),game=flight()
  game.player.airY=.24
  pose.previous(game)
  next(game,-.09,.008)
  const taper=pose.sample(game,.98).rise
  assert(taper<0&&taper>-.07,'retire before the next contact')
  pose.previous(game)
  next(game,-.09,.008)
  const before=JSON.stringify(game)
  assert.equal(Math.abs(pose.sample(game,.98).rise),0)
  assert.equal(JSON.stringify(game),before)
  game.player.airborne=false
  pose.clear()
  assert.deepEqual(pose.sample(game,.5),{rise:0,pitch:0})
})

function ramp(Ctor,modern){
  const game=new Ctor(19),p=game.player,r=game.ramps.find(item=>!item.truck)
  if(modern)assert(configureDrive(game,'sport',null,{},modern==='old'?axleRuleset:undefined))
  game.traffic.length=game.bots.length=0
  // The old fixed kick made the 49 m/s jump tall enough for this >2.1 m
  // interpolation stress test; use a fast run on the actual 1.15:9 lip too.
  Object.assign(p,{x:r.x,s:r.s-12,v:modern===true?72:49,altitude:Ctor===Arcade?arcadeHeight(r.s-12):0})
  return game
}
function cadence(Ctor,modern,intervals){
  const game=ramp(Ctor,modern), reference=ramp(Ctor,modern)
  const clock=new TickClock(),pacer=new Pacer(),pose=new LocalFlightPose()
  const cmd={throttle:.6,brake:0,steer:0}
  const physics=[]
  const snapshot=g=>[g.time,g.player.s,g.player.airY,g.player.airPitch,g.player.flight,g.player.landings,g.player.airborne]
  physics.push(snapshot(reference))
  for(let i=0;i<330;i++){reference.step(stepSeconds,cmd);physics.push(snapshot(reference))}
  let largest=0,forecast=0,n=0,now=1000
  const hops=new Set()
  for(let f=0;f<145;f++){
    const ms=intervals[f%intervals.length]
    now+=ms
    const ticks=clock.add(ms/1000)
    for(let i=0;i<ticks;i++){
      if(i===ticks-1)pose.previous(game)
      game.step(stepSeconds,cmd)
    }
    const p=game.player,current=physics[clock.ticks]
    const before=snapshot(game)
    assert.deepEqual(before,current)
    if(!pacer.due(now,60))continue
    const extra=pose.sample(game,clock.remainder)
    assert.deepEqual(snapshot(game),before,'display is read-only')
    const after=physics[clock.ticks+1]
    if(!p.airborne||!after[6]||p.airY<2.1||p.flight<.12)continue
    const exact=current[2]+(after[2]-current[2])*clock.remainder
    largest=Math.max(largest,Math.abs(current[2]-exact))
    forecast=Math.max(forecast,Math.abs(current[2]+extra.rise-exact))
    hops.add(ticks)
    n++
  }
  return {largest,forecast,n,hops:[...hops].sort()}
}
test('real Race and Arcade jumps keep physics exact and reduce substep height error without changing normal 60 Hz draws',t=>{
  for(const [Ctor,modern] of [[Race,false],[Arcade,false],[Arcade,'old'],[Arcade,true]]){
    const jitter=[-.18,.43,-.59,.34].map(x=>1000/60+x)
    const irregular=cadence(Ctor,modern,jitter)
    const exact60=cadence(Ctor,modern,[1000/60])
    assert(irregular.n>20)
    assert.deepEqual(irregular.hops,[1,3])
    assert(irregular.largest>.05)
    assert(irregular.forecast<.003)
    assert.deepEqual(exact60.hops,[2])
    assert.equal(exact60.largest,0)
    assert.equal(exact60.forecast,0)
    t.diagnostic(Ctor.name+' '+(modern?'Sport':'Classic')+' max discrete→fractional height disagreement: '+
      (100*irregular.largest).toFixed(2)+' → '+(100*irregular.forecast).toFixed(2)+' cm on '+irregular.n+' airborne frames')
  }
})

test('a changing grade cannot leak relative pitch into the rendered modern airborne attitude',()=>{
  const pose=new LocalFlightPose(),game=flight()
  game.player.dynamics={deflection:0,flightAngle:.18}
  pose.previous(game)
  next(game,.08,-.041) // road grade changes by +.045, body rotates +.004
  game.player.dynamics.flightAngle=.184
  const snapshot=JSON.stringify(game)
  assert.ok(Math.abs(pose.sample(game,.75).pitch-.003)<1e-10)
  assert.ok(Math.abs(pose.sample(game,.75).rise-.06)<1e-10)
  assert.equal(JSON.stringify(game),snapshot)
})

test('the first verified upward tick smooths display cadence without forecasting takeoff itself',()=>{
  const pose=new LocalFlightPose(),game=flight()
  game.player.flight=0
  game.player.airY=0
  pose.previous(game)
  assert.equal(pose.sample(game,.75).rise,0)
  next(game,.07,.004)
  assert.ok(Math.abs(pose.sample(game,.75).rise-.0525)<1e-10)
  assert.equal(game.player.airY,.07)
})
