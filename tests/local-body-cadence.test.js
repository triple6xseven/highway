import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {City} from '../src/city/drive.js'
import {Arcade} from '../src/arcade.js'
import {LocalFlightPose} from '../src/local-flight-pose.js'
import {configureDrive} from '../src/physics/session.js'
import {TickClock,stepSeconds as step} from '../src/physics/version.js'

const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const read=p=>[p.x,p.yaw,p.pitch,p.roll,p.dynamics.deflection]
const offsets=o=>o?[o.lane,o.yaw,o.pitch,o.roll,o.heave]:[0,0,0,0,0]
const command=n=>({throttle:n<250?1:.6,steer:n<125?0:.32*Math.sin((n-125)/35)})
function game(){
  const g=new Arcade(17)
  assert(configureDrive(g,'sport'))
  g.traffic.length=g.bots.length=0
  return g
}

// Reference is the *next* independently integrated authoritative tick, not
// the same secant used by the renderer. Measure the actual sprung and rigid
// coordinates used to place the shell. No change to a fixed-step car allowed.
test('acceleration and steering at regular and uneven frame rates follow fractional body motion without consuming simulation ticks',t=>{
  const ref=game(),refPos=[read(ref.player)]
  for(let n=0;n<350;n++){ref.step(step,command(n));refPos.push(read(ref.player))}
  for(const hz of [30,60,90,120,144,240,'uneven']){
    const g=game(),clock=new TickClock(),presenter=new LocalFlightPose()
    const raw=[0,0,0,0,0],drawn=[0,0,0,0,0]
    let n=0,frames=0,f=0
    while(n<315){
      const ticks=clock.add(hz==='uneven'?[.012,.020,.013,.019][f++%4]:1/hz)
      for(let j=0;j<ticks;j++){
        if(j===ticks-1)presenter.previous(g)
        g.step(step,command(n++))
      }
      const p=g.player,r=read(p),fraction=clock.remainder
      const d=offsets(presenter.sample(g,fraction).body)
      assert.deepEqual(read(p),refPos[n]);assert.equal(g.hits,0)
      // Outside of either drive input edge and before any out-of-lane guard.
      if(n<15||n>235&&n<258||Math.abs(p.x)>12)continue
      frames++
      for(let i=0;i<5;i++){
        const exact=(i===1?turn(refPos[n+1][i]-r[i]):refPos[n+1][i]-r[i])*fraction
        raw[i]+=Math.abs(exact);drawn[i]+=Math.abs(d[i]-exact)
      }
    }
    assert(frames>55)
    t.diagnostic(`${hz}Hz, ${frames} frames: mean absolute road lane/yaw/sprung pitch/roll/heave error ${raw.map(x=>(x/frames).toExponential(2))} -> ${drawn.map(x=>(x/frames).toExponential(2))}`)
    if([30,60,120].includes(hz))assert.deepEqual(drawn,[0,0,0,0,0])
    else for(let i=0;i<5;i++){assert(raw[i]>.0001);assert(drawn[i]<.38*raw[i],`Hz ${hz}, axis ${i}: ${drawn[i]} vs ${raw[i]}`)}
  }
})

function sample(change=()=>{},city=false){
  const presenter=new LocalFlightPose(),p={alive:true,x:1,yaw:Math.PI-.01,pitch:0,roll:0,
    airborne:false,airY:0,strut:0,roadPulse:0,hits:0,landings:0}
  const g={city,hits:0,time:0,player:p,course:null,setup:{},warps:0}
  presenter.previous(g)
  Object.assign(p,{x:1.04,yaw:-Math.PI+.01,roll:.005,pitch:-.004,strut:.002})
  g.time=step;change(g)
  return presenter.sample(g,.5).body
}

test('short-arc yaw and independent suspension have no residual transform after submission',()=>{
  const delta=sample(),spring=new Group()
  spring.rotation.set(.019,.12,-.07,'YXZ');spring.position.y=.32
  const pose=()=>[...spring.position.toArray(),...spring.rotation.toArray(),...spring.quaternion.toArray()]
  const before=pose();assert(Math.abs(delta.yaw-.01)<1e-12);assert(Math.abs(delta.lane-.02)<1e-12)
  for(let i=0;i<8;i++){
    delta.apply(spring)
    assert.equal(spring.position.y,.321);assert.equal(spring.rotation.x,.017);assert.equal(spring.rotation.z,-.0675)
    delta.restore(spring);assert.deepEqual(pose(),before)
  }
  assert.equal(sample(()=>{},true).lane,0,'the City boom and hero already share world x/z')
})

test('contact, recovery, mount changes and discontinuities discard the current body estimate',()=>{
  for(const change of [g=>g.warps++,g=>g.player.hits++,g=>g.hits++,g=>g.player.landings++,
    g=>g.player.roadPulse++,g=>g.setup={},g=>g.course={},g=>g.time+=step,g=>g.player.alive=false,
    g=>g.player.recovery=.2,g=>g.player.x=34,g=>g.player.pitch=1.1,g=>g.player.yaw=0,
    g=>g.player.strut=NaN,g=>g.player.tumbleRoll=.71,g=>g.player.tumblePitch=.23,
    g=>g.player.airborne=true,g=>g.player={...g.player}])assert(!sample(change),String(change))
})

test('City roof run: airborne shell and steering follow the remainder but the body never acquires horizontal lead',t=>{
  const reference=new City(101,0,'sport');reference.travel('roofs')
  const tape=[read(reference.player)],command={throttle:1}
  for(let n=0;n<1651;n++){reference.step(step,command);tape.push(read(reference.player))}
  for(const hz of [30,60,90,120,144,240]){
    const g=new City(101,0,'sport'),clock=new TickClock(),presenter=new LocalFlightPose()
    g.travel('roofs')
    let n=0,frames=0;const raw=[0,0],shown=[0,0]
    while(n<1646){
      const ticks=clock.add(1/hz)
      for(let j=0;j<ticks;j++){if(j===ticks-1)presenter.previous(g);g.step(step,command);n++}
      const p=g.player,r=read(p),fraction=clock.remainder,d=offsets(presenter.sample(g,fraction).body)
      assert.deepEqual(read(p),tape[n]);assert.equal(d[0],0)
      if(!(p.airborne&&p.airY>1.3&&p.flight>.06))continue
      frames++
      for(const i of [1,2,3,4]){
        const ref=(i===1?turn(tape[n+1][i]-r[i]):tape[n+1][i]-r[i])*fraction
        const k=Number(i===4)
        raw[k]+=Math.abs(ref);shown[k]+=Math.abs(d[i]-ref)
      }
    }
    assert(frames>35)
    for(let i=0;i<2;i++){
      if([30,60,120].includes(hz)||raw[i]===0){assert.equal(raw[i],0);assert.equal(shown[i],0)}
      else{assert(shown[i]<raw[i]*.35,`City ${hz}Hz, ${shown[i]} vs ${raw[i]}`)}
    }
    if(![30,60,120].includes(hz))assert(raw.some(x=>x>0))
    t.diagnostic(`City ${hz}Hz: ${frames} airborne frames, mean attitude (rad) / heave (m) error ${raw.map(x=>x/frames)} -> ${shown.map(x=>x/frames)}`)
  }
})

test('a rising fixed deck is sampled along its face, stopping at its lip; never anticipate footing',()=>{
  const ramp={s:20,x:3,length:9,height:1.15,truck:false}
  function deck(from=17,to=17.4,change=()=>{}){
    const o=new LocalFlightPose(),y=s=>ramp.height*(1+(s-ramp.s)/ramp.length)
    const g={time:0,ramps:[{...ramp}],player:{x:ramp.x,yaw:0,roll:0,pitch:0,airPitch:0,
      airborne:false,airY:y(from),s:from,alive:true}}
    o.previous(g);g.time=step;g.player.s=to;g.player.airY=y(to);change(g)
    return o.sample(g,.75)
  }
  const d=deck();assert.equal(d.deck.s,20)
  assert(Math.abs(d.advance-.30)<1e-10)
  assert(Math.abs(d.rise-d.advance*ramp.height/ramp.length)<1e-12)
  const lip=deck(19.5,19.9);assert(Math.abs(lip.advance-.1)<1e-12)
  for(const bad of [g=>g.ramps[0].truck=true,g=>g.ramps[0].s+=.01,g=>g.player.x+=2,g=>g.player.airY+=.02,
    g=>g.player.recovery=.2,g=>g.player.hits=1,g=>g.player.airborne=true,g=>g.warps=1])assert(!deck(17,17.4,bad).deck,String(bad))
  assert(!deck(10.9,11.3).deck,'do not extrapolate first contact')
  assert(!deck(19.5,20.05).deck,'do not extrapolate past liftoff')
})
