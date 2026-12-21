import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {PassRun} from '../src/pass-run.js'
import {passSlide} from '../src/pass-slide.js'
import {driftGauge} from '../src/drift-gauge.js'
import {stepSeconds as dt} from '../src/physics/version.js'

function activeRun(){
  const gate=climbs[1],game=new City(1,1,'downhill'),p=game.player
  assert(game.startRidge(gate,1))
  const run=new PassRun()
  run.bind(game,gate.index)
  const dtick=(move=.2,player={},tyres={})=>{
    game.time+=dt
    p.climb-=move
    Object.assign(p,{slip:.38,v:20,railGap:2,reverse:false,impact:0,airborne:false,...player})
    Object.assign(p.dynamics,{yawRate:0,recovering:0,rearLoad:4500,rearSlip:-.34,longitudinal:15,...tyres})
    run.tick(game)
  }
  while(p.climb>=crest)dtick()
  assert(run.active&&!run.waiting&&run.valid)
  return {game,run,dtick}
}

test('live City point labels distinguish spin, speed, rear grip, progress and contact without changing credit',()=>{
  let a=activeRun()
  assert.equal(a.run.slideState,passSlide.hold)
  for(let n=0;n<13;n++)a.dtick()
  assert.equal(a.run.score,0)
  assert.equal(a.run.slideState,passSlide.hold)
  for(let n=0;n<18;n++)a.dtick()
  assert(a.run.score>0)
  assert.equal(a.run.slideState,passSlide.clean)
  for(const [move,car,tyres,reason] of [
    [.2,{slip:1.07},{},passSlide.spin],
    [.2,{slip:1.45},{},passSlide.spin],
    [.2,{v:9},{},passSlide.speed],
    [0,{}, {},passSlide.progress],
    [.2,{}, {rearLoad:0},passSlide.grip],
    [.2,{railGap:0},{},passSlide.contact],
    [.2,{airborne:true},{},passSlide.air],
    [.2,{slip:.07},{},passSlide.angle]
  ]){
    const earned=a.run.score
    for(let i=0;i<19;i++)a.dtick(move,car,tyres)
    assert.equal(a.run.score,earned)
    assert.equal(a.run.slideState,reason)
  }
  for(let i=0;i<36;i++)a.dtick()
  assert.equal(a.run.slideState,passSlide.clean)
})

function meter(){
  const needle={style:{}},seen=[]
  const angle={textContent:''},chain={
    hidden:false,
    classList:{toggle(kind,on){assert.equal(kind,'wall');chain.wall=on}},
    set textContent(value){seen.push(value)}
  }
  const gauge={hidden:true,append:n=>assert.equal(n,chain),querySelector:()=>needle,firstElementChild:angle}
  return {gauge,chain,angle,needle,seen}
}

test('mountain gauge displays withheld reasons, suppresses one-frame flicker and keeps split views separate',t=>{
  const [a,b]=[meter(),meter()]
  const prev=globalThis.document
  t.after(()=>{if(prev===undefined)delete globalThis.document;else globalThis.document=prev})
  let next=a.chain
  globalThis.document={createElement:()=>next}
  const [left,right]=[driftGauge(a.gauge,{hideCityDrift:true}), (next=b.chain,driftGauge(b.gauge,{hideCityDrift:false}))]
  const west={city:true,time:1,player:{ridge:2,slip:1.09},localPass:{active:true,waiting:false,slideState:passSlide.spin,multiplier:1,wallUntil:0}}
  const east={city:true,time:1,player:{ridge:10,slip:.38},localPass:{active:true,waiting:false,slideState:passSlide.clean,multiplier:1.31,wallUntil:1.5}}
  left(west,false)
  right(east,false)
  assert.deepEqual(a.seen,['Too sideways'])
  assert.deepEqual(b.seen,['Clean ×1.31'])
  assert(!a.gauge.hidden&&!b.gauge.hidden)
  assert.equal(a.needle.style.transform,'translateX(48%)')
  assert.equal(b.needle.style.transform,'translateX(24.25%)')
  assert.equal(a.needle.style.left,undefined,'motion must not set layout coordinates')
  assert(b.chain.wall)
  west.time+=.02
  west.localPass.slideState=passSlide.progress
  left(west,false)
  west.time+=.02
  west.localPass.slideState=passSlide.spin
  left(west,false)
  assert.deepEqual(a.seen,['Too sideways'])
  west.time+=.02
  west.localPass.slideState=passSlide.hold
  left(west,false)
  west.time+=.13
  left(west,false)
  west.localPass.slideState=passSlide.clean
  west.time+=.01
  left(west,false)
  assert.deepEqual(a.seen,['Too sideways','Hold the slide','Clean ×1.00'])
  assert.deepEqual(b.seen,['Clean ×1.31'])
  east.player.ridge=0
  right(east,false)
  assert(b.chain.hidden&&!b.gauge.hidden,'an ordinary street retains its existing angle gauge only')
})

test('City free-roam gauge stays out of the way until a slide, without changing manual or pass displays',t=>{
  const parts=meter(),prev=globalThis.document,saved={}
  t.after(()=>{if(prev===undefined)delete globalThis.document;else globalThis.document=prev})
  globalThis.document={createElement:()=>parts.chain}
  const paint=driftGauge(parts.gauge,saved)
  const g={city:true,time:0,warps:1,player:{ridge:0,slip:0,v:0}}
  paint(g,false)
  assert(parts.gauge.hidden,'no idle 0° gauge in ordinary City')
  g.player.v=8
  g.player.slip=.12
  paint(g,false)
  assert(!parts.gauge.hidden)
  assert.equal(parts.angle.textContent,'7°')
  g.player.slip=0
  g.time=1
  paint(g,false)
  assert(!parts.gauge.hidden,'brief straightening should not flash the gauge')
  g.time=1.2
  paint(g,false)
  assert(parts.gauge.hidden)
  g.player.slip=.25
  paint(g,false)
  assert(!parts.gauge.hidden)
  g.warps++
  g.player.slip=0
  paint(g,false)
  assert(parts.gauge.hidden,'do not carry the slide cue to another stop')
  saved.hideCityDrift=false
  paint(g,false)
  assert(!parts.gauge.hidden,'honor an explicit saved show choice')
  saved.hideCityDrift=true
  paint(g,false)
  assert(parts.gauge.hidden)
  g.player.ridge=1
  paint(g,false)
  assert(!parts.gauge.hidden,'a mountain pass always keeps its instrument')
})

test('straight ticks and held contact clear each active pass chain only once',()=>{
  const {run,dtick}=activeRun()
  for(let i=0;i<24;i++)dtick()
  assert(run.score>0&&run.until>0)
  const reset=run.resetSlide
  let resets=0
  run.resetSlide=function(){resets++;return reset.call(this)}

  const score=run.score
  for(let i=0;i<240;i++)dtick(.2,{impact:.4})
  assert.equal(resets,1)
  assert.equal(run.score,score)
  assert.equal(run.until,0)
  assert.equal(run.slideState,passSlide.contact)

  for(let i=0;i<27;i++)dtick()
  assert(run.score>score&&run.until>0)
  // Lose grip gradually, not by contact: preserve the grace interval,
  // then expire it once, even through two further seconds of straight.
  for(let i=0;i<120;i++)dtick(.2,{}, {rearLoad:0})
  assert(run.until>0)
  assert.equal(resets,1)
  for(let i=0;i<240;i++)dtick(.2,{}, {rearLoad:0})
  assert.equal(resets,2)
  assert.equal(run.until,0)
  assert.equal(run.multiplier,1)
})
