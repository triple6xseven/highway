import {half,wrap} from '../src/city/grid.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {ChaseMount,chaseMountAllowed} from '../src/chase-mount.js'
const rad=x=>x*Math.PI/180
const game=()=>({time:0,warps:0,player:{x:0,z:0,s:0,v:0,roll:0,airY:0,dynamics:{ax:0,ay:0}}})
function step(cam,g,dt,heading=0,w=896,h=414){g.time+=dt;return cam.update(g,dt,heading,g.player.x,w,h)}
test('closed form follows the same speed, steering and load sequence from 20–144 Hz',()=>{
  const run=hz=>{const c=new ChaseMount(),g=game();c.update(g,1/hz,0,0,896,414,true);const p=g.player;for(let i=1;i<=hz*3;i++){const t=i/hz;p.v=20*t;p.s=10*t*t;p.x=1.2*Math.sin(t*1.6);p.roll=.09*Math.sin(t);p.dynamics.ax=6*Math.sin(t);p.dynamics.ay=9*Math.sin(1.7*t);step(c,g,1/hz,.64*Math.sin(t))}return [c.yaw,c.lane,c.distance,c.height,c.shoulder,c.lens,c.horizon]}
  const reference=run(144);for(const hz of [20,30,50,60,90,120])run(hz).forEach((value,i)=>assert.ok(Math.abs(value-reference[i])<.008,`${hz}Hz, ${i}: ${value} vs ${reference[i]}`))
})
test('wraps on the short arc and a tumbling, airborne chassis never spins the view',()=>{
  const c=new ChaseMount(),g=game(),p=g.player;p.v=42;step(c,g,1/60,rad(179));for(let i=0;i<60;i++)step(c,g,1/60,rad(-179));assert.ok(Math.abs(c.yaw)>rad(178));const stable=c.yaw
  p.airborne=true;for(let i=0;i<120;i++){p.roll=i*.35;p.dynamics.ay=100;step(c,g,1/60,.36*i);assert.ok(Math.abs(c.horizon)<.001);assert.ok(Math.abs(c.yaw-stable)<.0001)}
  p.airborne=false;p.tumbleRoll=2.7;for(let i=0;i<30;i++)step(c,g,1/60,0);assert.ok(Math.abs(c.yaw-stable)<.0001)
  p.tumbleRoll=p.roll=0;step(c,g,1/60,0);assert.ok(Math.abs(c.yaw)>2.9,'landing does not snap to 180°')
})
test('braking compresses the boom, acceleration stretches it; portrait keeps the car in frame',()=>{
  const c=new ChaseMount(),g=game(),p=g.player;p.v=40;step(c,g,1/60);const cruise=c.distance
  p.dynamics.ax=10;for(let i=0;i<90;i++)step(c,g,1/60);assert.ok(c.distance>cruise+.45)
  p.dynamics.ax=-10;p.dynamics.ay=11;for(let i=0;i<120;i++){p.x+=.1;step(c,g,1/60,0,390,844);assert.ok(Math.abs(c.lane-p.x)<=.521)}
  assert.ok(c.distance<cruise-.45);assert.ok(c.height>.11);assert.ok(c.shoulder<-.3);assert.ok(c.lens<3.45)
})
test('orientation, restart, route warp, reconnect, renderer park, and hidden-time gaps rebase all springs',()=>{
  const c=new ChaseMount(),g=game(),p=g.player;p.v=40;const initial=()=>{p.dynamics.ax=10;for(let i=0;i<80;i++)step(c,g,1/60,.6);assert.ok(c.load.value>.8)}
  for(const reset of [()=>{g.warps++},()=>{g.match={}},()=>{g.time+=4},()=>{g.time-=1},()=>{p.s+=42},()=>{c.off()}]){initial();reset();step(c,g,1/60,1.3);assert.equal(c.load.value,0);assert.ok(Math.abs(c.yaw-1.3)<1e-10)}
  initial();step(c,g,1/60,1.4,390,844);assert.equal(c.load.value,0);assert.ok(Math.abs(c.yaw-1.4)<1e-10);initial();step(c,g,1,1.4);assert.equal(c.load.value,0)
})
test('a paused redraw preserves spring velocity; joining a jump uses travel, not the spinning roof',()=>{
  const c=new ChaseMount(),g=game();g.city=true;g.player.v=32;g.player.airborne=true;g.player.mx=0;g.player.mz=-32
  step(c,g,1/60,Math.PI);assert.equal(c.yaw,0,'joined mid-jump, facing along horizontal momentum')
  g.player.airborne=false;g.player.dynamics.ax=9;for(let i=0;i<20;i++)step(c,g,1/60,i*.012)
  const a=[c.yaw,c.load.value,c.load.rate,c.distance,c.horizon];step(c,g,0,1.52)
  assert.deepEqual([c.yaw,c.load.value,c.load.rate,c.distance,c.horizon],a)
})
test('a continuous drive over either periodic City seam does not imitate a teleport',()=>{
  const c=new ChaseMount(),g=game(),p=g.player;g.city=true;p.v=45;p.x=half-4;p.z=-half+4;p.dynamics.ax=9
  for(let i=0;i<80;i++)step(c,g,1/60,.4);const loaded=c.load.value
  p.x=wrap(half+.2);p.z=wrap(-half-.2);p.s+=6;step(c,g,1/60,.4);assert(c.load.value>=loaded)
  p.x=wrap(p.x+70);step(c,g,1/60,.4);assert.equal(c.load.value,0,'a real unflagged teleport still re-seeds')
})
test('only the normal external chase opts in: preserve cockpit, close, reduced and protected passes',()=>{
  for(const name of ['cockpit','driver','bonnet','close','free','rear'])assert.equal(chaseMountAllowed(name,false,false),false)
  assert.ok(chaseMountAllowed('chase',false,false));assert.equal(chaseMountAllowed('chase',true,false),false);for(const preview of [true,{},['split']])assert.equal(chaseMountAllowed('chase',false,preview),false)
})

test('rotating a phone during a drifting takeoff preserves the seen bearing, but a warp reacquires momentum',()=>{
  const rig=new ChaseMount(),g=game(),p=g.player
  g.city=true;p.v=42;p.mx=0;p.mz=-42
  step(rig,g,1/60,.55);p.airborne=true;step(rig,g,1/60,.55)
  const takeoff=rig.yaw
  for(const [w,h] of [[390,844],[896,414]]){step(rig,g,1/60,-2.61,w,h);assert.equal(rig.yaw,takeoff)}
  g.warps++;step(rig,g,1/60,-2.61,390,844)
  assert.equal(rig.yaw,0,'a teleport coincident with rotation must not retain an old heading')
})
