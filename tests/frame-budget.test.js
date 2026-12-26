import test from 'node:test'
import assert from 'node:assert/strict'
import { FrameBudget } from '../src/frame-budget.js'
import {detectDevice,normalizeGraphics,renderPlan,renderCeiling,stockWidePhoneSurface,Pacer,displayProfile,selectProfile} from '../src/graphics.js'
function stream(b,fps,seconds,automatic=false){
  let changes=0
  for(let i=0;i<fps*seconds;i++)changes+=Number(b.sample(1/fps,automatic))
  return changes
}
test('One active graphics profile, one remembered custom setup and reversible battery mode',()=>{
  const graphics=normalizeGraphics({telemetry:true,aa:'none',effects:'low',resolution:80})
  const saved={graphics,quality:'ultra',drawDistance:'far'}
  assert.equal(displayProfile(saved),'custom')
  selectProfile(saved,'eco')
  assert.equal(saved.graphics,graphics)
  assert.equal(graphics.effects,'auto')
  assert.equal(saved.drawDistance,'auto')
  assert.ok(graphics.telemetry)
  selectProfile(saved,'custom')
  assert.equal(saved.quality,'ultra')
  assert.equal(saved.graphics.effects,'low')
  assert.equal(saved.drawDistance,'far')
  selectProfile(saved,'saver')
  const plan=renderPlan(detectDevice(),saved.quality,saved.graphics)
  assert.equal(plan.target,30)
  assert.equal(plan.resolution,1)
  selectProfile(saved,'saver')
  assert.equal(graphics.resolution,80)
  assert.equal(displayProfile(saved),'custom')
})

test('a budget Android starts light, honours overrides and counts 30 FPS as healthy',()=>{
  const device=detectDevice({userAgent:'Mozilla (Linux Google Android)',deviceMemory:4,hardwareConcurrency:8})
  const g=normalizeGraphics({aa:'other',resolution:NaN})
  const plan=renderPlan(device,'auto',g)
  assert.equal(plan.target,30)
  assert.equal(plan.scale,1.18)
  assert.equal(g.resolution,100)
  assert.equal(g.aa,'auto')
  assert.equal(renderPlan(device,'ultra',g).scale,3)
  assert.equal(renderPlan(detectDevice({userAgent:'iPhone'}),'auto',g).scale,2.1)
  const b=new FrameBudget()
  b.reset(plan.target,.68)
  assert.equal(stream(b,30,12),0)
  assert.ok(stream(b,22,6)>0)
  for(const hz of [60,90,120]){
    const p=new Pacer()
    let submitted=0
    for(let n=0;n<hz*4;n++)submitted+=Number(p.due(1000*n/hz,30))
    assert.equal(submitted,120)
  }
})
test('A capped draw follows the nearest refresh through timestamp jitter and a pause',()=>{
  for(const panel of [59.94,60,90,120]){
    const p=new Pacer()
    const stride=Math.round(panel/30)
    for(let i=0;i<Math.round(panel*6);i++){
      const now=i*1000/panel+Math.sin(i*.72)*1.6+Math.sin(i*.29)*1.1
      assert.equal(p.due(now,30),i%stride===0)
    }
    assert.ok(p.due(7600,30))
    assert.ok(!p.due(7616,30))
    assert.ok(p.due(7633,30))
    assert.ok(p.due(7650,0))
    assert.ok(p.due(7666,60))
  }
})

test('switching Eco to Ultra under pressure avoids a full-size allocation on resume',()=>{
  const b=new FrameBudget()
  b.reset(0)
  stream(b,30,10)
  const eco=1.1,ultra=Math.sqrt(4200000/(1195*552))
  const before=b.scale(eco)
  assert.equal(b.level,4)
  b.reconfigure(0,.8,eco,ultra)
  assert.ok(b.scale(ultra)<=before*1.1)
  assert.equal(b.reserve,2)
  b.reconfigure(30,.68,ultra,1)
  assert.ok(!b.capped)
  b.reconfigure(60,.8,1,ultra)
  stream(b,60,98)
  assert.equal(b.scale(ultra),ultra)
  b.reconfigure(120,.8,eco,ultra)
  assert.equal(b.scale(ultra),ultra)
})

test('isolated stutters and a short stall do not lower resolution',()=>{
  const b=new FrameBudget()
  stream(b,60,8)
  stream(b,20,1)
  stream(b,60,9)
  assert.equal(b.level,0)
})
test('sustained load drops to a bounded budget, recovery is gradual',()=>{
  const b=new FrameBudget()
  assert.equal(stream(b,30,30),2)
  assert.equal(b.level,4)
  assert.equal(b.scale(1.1),.8)
  assert.equal(stream(b,60,10),0)
  assert.equal(stream(b,60,8),1)
  assert.equal(b.level,3)
  assert.equal(stream(b,60,80),3)
  assert.equal(b.scale(3),3)
  assert.equal(stream(b,48,5),1)
  b.reset()
  assert.equal(b.level,0)
})

test('Explicit 120 FPS has a bounded surface fallback and a way back after a prolonged 16 FPS valley',()=>{
  const b=new FrameBudget()
  b.reset(120)
  stream(b,16,2.4)
  assert.equal(b.level,4)
  const normal=b.scale(3.3)
  stream(b,16,1.3)
  assert.ok(!b.capped&&b.reserve===1&&b.scale(3.3)<normal)
  stream(b,16,1.3)
  assert.ok(!b.capped&&b.reserve===2&&b.scale(3.3)<=1.04&&b.scale(.85)>=.8)
  const slow=b.scale(3.3)
  assert.equal(stream(b,15,7),0)
  assert.equal(b.scale(3.3),slow)
  stream(b,30,5)
  assert.equal(b.capped,false)
  assert.equal(b.reserve,2)
  stream(b,60,17)
  assert.equal(b.reserve,0)
  assert.equal(b.scale(3.3),normal)
  b.reset(30)
  stream(b,30,8)
  assert.equal(b.reserve,0)
})

test('The reserve can release after irregular 30 Hz pacing and a 48 Hz recovery',()=>{
  const b=new FrameBudget()
  b.reset(0)
  stream(b,16,6,true)
  assert.ok(b.capped&&b.reserve===2)
  for(let i=0;i<80;i++){b.sample(1/60,true);b.sample(3/60,true)}
  assert.equal(b.capped,false)
  stream(b,48,9,true)
  assert.equal(b.reserve,1)
  stream(b,48,12,true)
  assert.equal(b.reserve,1)
})

test('Auto measures the smaller surface before pacing at 30 and backs off a failed upgrade',()=>{
  const b=new FrameBudget()
  b.reset(0)
  const play=(fps,s)=>{for(let i=0;i<fps*s;i++)b.sample(1/fps,true)}
  play(30,8.5)
  assert.equal(b.level,4)
  assert.ok(!b.capped)
  play(60,17)
  assert.equal(b.level,3)
  play(50,4.2)
  assert.equal(b.level,4)
  assert.ok(!b.capped)
  assert.equal(b.reason,'smaller')
  play(60,18)
  assert.equal(b.level,4)
  play(60,14)
  assert.equal(b.level,3)
  play(31,9)
  assert.equal(b.reason,'pace30')
  assert.ok(b.capped)
  play(30,5)
  assert.ok(!b.capped)
})

test('Auto spaces out failed display-rate probes but retries at most 18 steady seconds apart',()=>{
  const b=new FrameBudget()
  b.reset(0)
  const play=(fps,seconds)=>{
    for(let i=0;i<fps*seconds;i++)b.sample(1/fps,true)
  }
  function waitForCap(){
    for(let i=0;i<32*16&&!b.capped;i++)b.sample(1/32,true)
    assert.ok(b.capped)
  }
  waitForCap()
  for(const [early,late] of [[4,1],[8,2],[16,3],[16,3]]){
    play(30,early)
    assert.ok(b.capped, 'do not repeat a failed display-rate probe immediately')
    play(30,late)
    assert.ok(!b.capped, 'always retry when capped presentation is steady')
    waitForCap()
  }
  play(30,19)
  assert.ok(!b.capped)
  play(56,12)
  waitForCap()
  play(30,5)
  assert.ok(!b.capped, 'a successful uncapped stretch restores the short first probe')
})

test('Phone passes exhaust a useful resolution reserve before automatic 30 Hz pacing',()=>{
  const b=new FrameBudget()
  const maximum=3
  const play=(fps,seconds)=>{
    for(let i=0;i<fps*seconds;i++)b.sample(1/fps,true,maximum)
  }
  play(60,12)
  assert.equal(b.scale(maximum),maximum)
  play(32,8.5)
  assert.equal(b.level,4)
  assert.equal(b.reserve,0)
  assert.ok(!b.capped)
  play(32,3.8)
  assert.equal(b.reserve,1)
  assert.equal(b.scale(maximum),1.176)
  assert.ok(!b.capped)
  play(32,4.2)
  assert.equal(b.reserve,2)
  assert.ok(b.scale(maximum)<1)
  assert.ok(!b.capped)
  play(46,14)
  assert.equal(b.reserve,2,'a partial recovery must not bounce the surface back up')
  play(32,18)
  assert.ok(!b.capped,'do not skip draws that already sustain more than 30 FPS')
  play(27,4.2)
  assert.ok(b.capped,'a genuinely slow final surface still gets the emergency cap')
  play(30,5)
  assert.ok(!b.capped)
  play(60,18)
  assert.equal(b.reserve,0)
})

test('Phone-only emergency pacing boundary is below 29 FPS on the final surface',()=>{
  for(const [fps,capped] of [[28,true],[28.9,true],[29,false],[29.1,false],[30,false],[31,false]]){
    const b=new FrameBudget()
    b.level=4
    b.reserve=2
    for(let i=0;i<Math.ceil(fps*4.3);i++)b.sample(1/fps,true,2.52)
    assert.equal(b.capped,capped,`${fps} FPS on a phone pass`)
  }
})

test('Auto avoids turning usable phone callbacks into 50 ms gaps at the smallest surface',()=>{
  const b=new FrameBudget(),p=new Pacer()
  const cadence=[2,2,1,2,2,2,2,1]
  const wobble=i=>Math.sin(i*.72)*1.6+Math.sin(i*.29)*1.1
  b.reset(0)
  b.level=4
  b.reserve=2
  let now=1000,draw=now
  for(let i=0;i<1800;i++){
    now+=cadence[i%cadence.length]*1000/60+wobble(i)-wobble(i-1)
    if(!p.due(now,b.capped?30:0))continue
    assert.ok(now-draw<50,'do not insert an extra refresh into a 33 ms gap')
    b.sample((now-draw)/1000,true,2.52)
    draw=now
  }
  assert.ok(!b.capped)
  assert.equal(b.reserve,2)
})

test('Phone passes quickly undo a failed resolution increase and space out retries',()=>{
  const b=new FrameBudget()
  let time=0
  const raised=[],restored=[]
  while(time<110){
    // Sustained, surface-dependent pressure: a render-bound phone can
    // have headroom on reserve and immediately lose it at the next size.
    const fps=b.reserve?56:36
    time+=1/fps
    if(!b.sample(1/fps,true,2.1))continue
    if(b.reason==='recover')raised.push(time)
    if(b.reason==='reserve'&&raised.length)restored.push(time)
  }
  assert.ok(raised.length>=3&&raised.length<=4,'recovery must retry without cycling rapidly')
  assert.ok(raised[2]-raised[1]>raised[1]-raised[0]+7,'a repeat failure must extend the wait')
  assert.equal(restored.length,raised.length)
  assert.ok(restored.every((t,i)=>t-raised[i]<3),'limit time spent on a failing surface')
  assert.equal(b.reserve,1)
  assert.ok(!b.capped)
})

test('Phone passes forget failed reserve probes after a sustained recovery',()=>{
  const b=new FrameBudget()
  const play=(fps,seconds)=>{
    for(let i=0;i<fps*seconds;i++)b.sample(1/fps,true,2.1)
  }
  play(36,13)
  assert.equal(b.reserve,1)
  play(56,8)
  assert.equal(b.reserve,0)
  play(36,4.1)
  assert.equal(b.reserve,1)
  play(60,8)
  assert.equal(b.reserve,1,'wait longer after a failed probe')
  play(60,15)
  assert.equal(b.reserve,0,'recover when the larger surface is sustainable again')
  play(36,4.1)
  assert.equal(b.reserve,1)
  play(60,8)
  assert.equal(b.reserve,0,'a sustained recovery restores the short first probe')
})

test('Phone passes do not retry an identical floor or override a manual FPS target',()=>{
  const floor=new FrameBudget(),manual=new FrameBudget()
  for(let i=0;i<32*22;i++){
    floor.sample(1/32,true,1.1)
    manual.sample(1/32,false,3)
  }
  assert.equal(floor.reserve,0)
  assert.equal(floor.scale(1.1),.8)
  assert.equal(manual.reserve,0)
  assert.ok(!manual.capped)
  assert.ok(detectDevice({userAgent:'Mozilla (iPhone)'}).ios)
  assert.ok(detectDevice({platform:'MacIntel',maxTouchPoints:5}).ios)
  assert.ok(!detectDevice({platform:'MacIntel',maxTouchPoints:0}).ios)
})

test('sustained severe stalls after resume bypass the normal cooldown',()=>{
  const b=new FrameBudget()
  b.rest()
  assert.equal(stream(b,15,1),0)
  assert.equal(stream(b,15,.3),1)
  assert.equal(b.level,2)
  assert.equal(stream(b,60,4),0)
})

test('Adaptive quality defaults on and its setting survives presets, Custom, and Saver',()=>{
  assert.equal(normalizeGraphics({adaptiveQuality:'false'}).adaptiveQuality,true)
  const graphics=normalizeGraphics({adaptiveQuality:false,aa:'msaa',resolution:75,telemetry:true})
  const saved={graphics,quality:'ultra',drawDistance:'auto'}
  assert.equal(displayProfile(saved),'custom')
  selectProfile(saved,'high')
  assert.equal(displayProfile(saved),'high','an independent toggle is not a custom preset')
  assert.equal(saved.graphics,graphics)
  assert.equal(graphics.adaptiveQuality,false)
  selectProfile(saved,'saver')
  const saver=renderPlan(detectDevice(),saved.quality,graphics)
  assert.equal(saver.target,30)
  assert.equal(saver.aa,'fxaa')
  assert.ok(saver.lowFx)
  assert.equal(saver.adaptiveQuality,false)
  selectProfile(saved,'saver')
  graphics.adaptiveQuality=true
  selectProfile(saved,'custom')
  assert.equal(graphics.adaptiveQuality,true,'restoring Custom does not restore a stale lock')
  assert.equal(graphics.aa,'msaa')
  assert.equal(graphics.resolution,75)
  assert.equal(graphics.telemetry,true)
})

test('Locked Ultra keeps hardware and profile render ceilings even at 110%',()=>{
  const device=detectDevice({userAgent:'iPhone'})
  const locked=renderPlan(device,'ultra',normalizeGraphics({adaptiveQuality:false,aa:'msaa',resolution:110,target:'120'}))
  assert.equal(locked.target,120)
  assert.equal(locked.aa,'msaa')
  const scale=renderCeiling(locked,'ultra',3,1500,1000)
  assert.equal(scale,Math.sqrt(4200000/(1500*1000)))
  assert.equal(renderCeiling({...locked,resolution:.6},'ultra',3,1500,1000),scale*.6)
  assert.equal(renderCeiling({...locked,adaptiveQuality:true},'ultra',3,1500,1000),scale*1.1,
    'existing adaptive preset scale is unchanged')
})

test('Locking at high pressure restores L0 and holds fixed 30, 60 and 120 caps',()=>{
  for(const cap of [30,60,120]){
    const b=new FrameBudget()
    b.reset(cap)
    stream(b,16,6)
    assert.equal(b.level,4)
    assert.ok(b.reserve>=1)
    assert.ok(!b.capped)
    b.reconfigure(cap,.8,2.52,2.52,false,false)
    const revision=b.revision
    assert.deepEqual([b.level,b.reserve,b.capped,b.scale(2.52)],[0,0,false,2.52])
    assert.equal(stream(b,15,20),0)
    assert.equal(stream(b,120,20),0)
    assert.deepEqual([b.level,b.reserve,b.capped,b.revision],[0,0,false,revision])
    b.reconfigure(cap,.8,2.52,2.52,true,false)
    assert.equal(b.level,0)
    assert.equal(stream(b,15,.8),0,'discard previous pressure on re-enabling adaptation')
    assert.equal(stream(b,15,.6),1,'recover responsiveness with fresh pressure')
    assert.equal(b.level,2)
  }
})

test('Quality lock leaves Auto frame pacing and recovery independent from resolution',()=>{
  const b=new FrameBudget()
  b.reset(0,.8,false)
  const play=(fps,s)=>{for(let i=0;i<fps*s;i++)assert.equal(b.sample(1/fps,true,2.52),false)}
  play(34,12)
  assert.equal(b.capped,false)
  play(27,4)
  assert.equal(b.capped,true)
  assert.equal(b.reason,'pace30')
  assert.deepEqual([b.level,b.reserve,b.scale(2.52)],[0,0,2.52])
  play(30,5)
  assert.equal(b.capped,false)
  play(60,12)
  assert.deepEqual([b.level,b.reserve,b.scale(2.52)],[0,0,2.52])
})

test('auto phone pacing preserves scarce callbacks, while manual 30 and recovery keep pacing',()=>{
  const fixed=new Pacer(),auto=new Pacer()
  const arrivals=[18,18,44,66,21,34,41,59]
  let now=1000
  const windows=(count,series)=>{
    const total={auto:0,fixed:0,available:0,ms:0}
    for(let i=0;i<count;i++){
      const dt=series[i%series.length];now+=dt
      total.ms+=dt
      total.available++
      total.auto+=+auto.due(now,30,true)
      total.fixed+=+fixed.due(now,30)
    }
    return total
  }
  windows(48,arrivals)
  const starved=windows(160,arrivals)
  assert.equal(starved.auto,starved.available,'no extra skipped callbacks when browser is already below 29 Hz')
  assert.ok(starved.fixed<starved.available*.9,'negative control: deadline pacing drops additional usable callbacks')
  windows(80,[1000/60])
  const recovery=windows(240,[1000/60])
  assert.ok(recovery.auto>=118&&recovery.auto<=122)
  assert.equal(recovery.auto,recovery.fixed,'normal 30 FPS cadence returns once browser headroom is back')
})

test('slow-callback protection needs repeated evidence and never leaks into fixed 30',()=>{
  const p=new Pacer(),fixed=new Pacer()
  let now=1000
  for(let i=0;i<80;i++){now+=1000/60;assert.equal(p.due(now,30,true),fixed.due(now,30))}
  now+=200
  assert.ok(p.due(now,30,true))
  assert.equal(p.passthrough,false,'a single long interruption must not disable pacing')
  for(let i=0;i<50;i++){now+=40;p.due(now,30,true)}
  assert.ok(p.passthrough)
  now+=16
  assert.ok(p.due(now,30))
  assert.equal(p.passthrough,false)
  assert.equal(p.due(now+16,30),false)
})

test('auto preserves a near-30 Hz jittered phone ride once the protection has enough evidence',()=>{
  const auto=new Pacer(),manual=new Pacer()
  const arrivals=[16,34,32,49,20,34,50]
  let now=1000,drawn=0,fixedDrawn=0
  for(let i=0;i<350;i++){
    now+=arrivals[i%arrivals.length]
    const protect=auto.due(now,30,true)
    const fixed=manual.due(now,30)
    if(i>=70){drawn+=+protect;fixedDrawn+=+fixed}
  }
  assert.equal(drawn,280,'keep each available draw at 29.8 callbacks per second')
  assert.equal(fixedDrawn,240,'fixed pacing still enforces the requested cadence')
  const aboveHeadroom=new Pacer()
  for(let i=0;i<180;i++)aboveHeadroom.due(now+=1000/32,30,true)
  assert.equal(aboveHeadroom.passthrough,false,'do not expand the automatic guard beyond near-cap cadence')
})

test('alternating scarce callback windows keep every draw once Auto confirms the sustained cadence',()=>{
  const auto=new Pacer(),fixed=new Pacer()
  // Synthetic 60 Hz refresh skips, not a reconstruction of a device trace.
  // The halves have 17 and 13 callbacks, but the pair has only 30 in 1 s.
  const refreshes=[1,2,2,2,2,1,2,2,2,2,1,2,2,2,2,1,2,2,2,3,2,2,3,2,2,3,2,2,3,2]
  let now=1000,arrivals=0,draws=0,fixedDraws=0
  while(now-1000<27450){
    now+=refreshes[arrivals++%refreshes.length]*1000/60
    const draw=auto.due(now,30,true)
    draws+=Number(draw)
    fixedDraws+=Number(fixed.due(now,30))
    if(now-1000>2200)assert.ok(draw,'no lost draw after the cadence is established')
  }
  assert.ok(auto.passthrough)
  assert.ok(draws>=arrivals-8)
  assert.ok(fixedDraws<arrivals-100,'manual 30 preserves its deadline')
  // Do not keep bypassing the cap when a 120 Hz callback stream returns.
  for(let i=0;i<180;i++)auto.due(now+=1000/120,30,true)
  assert.equal(auto.passthrough,false)
  let recovered=0
  for(let i=0;i<240;i++)recovered+=Number(auto.due(now+=1000/120,30,true))
  assert.ok(recovered>=59&&recovered<=61)
})

test('one stalled callback on a steady 32 Hz panel does not trigger slow-cadence bypass',()=>{
  const p=new Pacer()
  let now=1000
  for(let i=0;i<180;i++){
    now+=i===70?200:1000/32
    p.due(now,30,true)
    assert.equal(p.passthrough,false)
  }
})

test('wide adaptive iPhone pass tries fewer pixels before pacing at the exhausted floor',()=>{
  const maximum=2.52,wide=new FrameBudget(),control=new FrameBudget()
  for(const b of [wide,control]){b.level=4;b.reserve=2}
  wide.setWidePass(true)
  const before=control.scale(maximum)
  // Trace-inspired pressure, not a model of measured phone FPS.
  for(let i=0;i<24*4.5;i++){wide.sample(1/24,true,maximum);control.sample(1/24,true,maximum)}
  assert.equal(control.capped,true,'negative control: old floor goes straight to 30 pacing')
  assert.equal(wide.capped,false,'give the smaller buffer a fresh measurement first')
  assert.equal(wide.wideRelief,true)
  const after=wide.scale(maximum)
  assert.equal(after,Math.max(.68,before*.86))
  assert.ok(after*after<before*before*.75,'material pixel work reduction')
  for(let i=0;i<24*4.5;i++)wide.sample(1/24,true,maximum)
  assert.equal(wide.capped,true,'still cap if the smaller buffer buys no usable draws')
  assert.equal(wide.wideRelief,true)
})

test('wide surface relief is one guarded step; it backs off a failed recovery probe',()=>{
  const b=new FrameBudget(),maximum=2.52
  b.setWidePass(true);b.level=4;b.reserve=2
  const play=(fps,secs)=>{for(let i=0;i<fps*secs;i++)b.sample(1/fps,true,maximum)}
  play(25,4.5)
  assert.ok(b.wideRelief)
  play(40,20)
  assert.ok(b.wideRelief,'a partial recovery does not repeatedly trade frames for sharpness')
  play(60,8.5)
  assert.equal(b.wideRelief,false,'a sustained recovery can restore the standard surface')
  assert.ok(b.wideTrial>0)
  play(27,3)
  assert.ok(b.wideRelief,'one freshly measured regression undoes the probe')
  assert.equal(b.wideRetry,10)
  play(60,9)
  assert.ok(b.wideRelief,'space out subsequent blur/sharpness oscillations')
  assert.equal(b.setWidePass(false),true,'leaving wide mode restores the standard resolution once')
  assert.equal(b.scale(maximum),b.scale(maximum,2,false))
  assert.equal(b.setWidePass(false),false)
})

test('wide relief does not override manual pacing or locked resolution',()=>{
  const maximum=2.52
  for(const [target,adaptive,automatic] of [[60,true,false],[30,true,false],[60,false,true]]){
    const b=new FrameBudget()
    b.reset(target,.8,adaptive)
    b.setWidePass(true)
    if(adaptive){b.level=4;b.reserve=2}
    for(let i=0;i<120;i++)b.sample(1/25,automatic,maximum)
    assert.equal(b.wideRelief,false)
  }
  const b=new FrameBudget()
  b.setWidePass(true);b.level=4
  b.reserve=1
  for(let i=0;i<24&&b.reserve===1;i++)b.sample(.055,true,3.3)
  assert.equal(b.reserve,2)
  assert.equal(b.capped,false,'measure emergency resize without simultaneously throwing away refreshes')
})

test('wide Auto skips no-op reserve surfaces on both normal and severe pressure paths',()=>{
  for(const dt of [1/26,.05]){
    const b=new FrameBudget(),maximum=1.1,changes=[]
    b.setWidePass(true);b.level=4
    for(let i=0;i<Math.ceil(4.5/dt);i++){
      const before=b.scale(maximum)
      if(b.sample(dt,true,maximum))changes.push([before,b.scale(maximum)])
    }
    assert.deepEqual(changes,[[.8,.8*.86]],'only one actual surface change')
    assert.equal(b.reserve,0)
    assert.equal(b.wideRelief,true)
  }
})

test('a slow cap inherited from City does not strand a wide pass above a useful surface',()=>{
  const run=(b,fps,seconds,maximum=0,automatic=true)=>{
    const changes=[]
    for(let i=0;i<Math.round(fps*seconds);i++){
      const revision=b.revision
      b.sample(1/fps,automatic,maximum)
      if(revision!==b.revision)changes.push(b.reason)
    }
    return changes
  }
  function cityCap(){
    const b=new FrameBudget()
    b.reset(0,.8)
    run(b,25,22)
    assert.deepEqual([b.capped,b.level,b.reserve],[true,4,0])
    b.setWidePass(true)
    return b
  }
  const b=cityCap(),maximum=2.52,previous=b.scale(maximum)
  assert.deepEqual(run(b,25,.4,maximum),[],'one late frame is not evidence')
  const events=run(b,25,35,maximum)
  assert.deepEqual(events,['uncap','reserve','reserve','reserve','pace30'])
  assert.ok(b.scale(maximum)<previous*.7&&b.wideRelief)
  assert.deepEqual(run(b,25,20,maximum),[],'do not keep probing when there is no smaller surface')
  for(const [hz,max,wide,auto] of [[30,maximum,true,true],[25,.65,true,true],[25,maximum,false,true],[25,maximum,true,false]]){
    const control=cityCap()
    control.setWidePass(wide)
    assert.deepEqual(run(control,hz,3,max,auto),[],'keep a healthy, non-reducible or ineligible presentation capped')
    assert.equal(control.capped,true)
  }
  const locked=cityCap()
  locked.reconfigure(0,.8,maximum,maximum,false,true)
  locked.setWidePass(true)
  assert.deepEqual(run(locked,25,15,maximum),[])
  assert.deepEqual([locked.capped,locked.level,locked.wideRelief,locked.scale(maximum)],[true,0,false,maximum])
})

test('entering a wide pass discards severe pressure measured under the City cap',()=>{
  const b=new FrameBudget()
  b.reset(60,.8,true)
  const dt=.07,maximum=.88
  for(let i=0;i<200&&!b.capped;i++)b.sample(dt,true)
  assert.deepEqual([b.capped,b.level,b.reserve],[true,4,1])
  for(let i=0;i<14;i++)b.sample(dt,true)
  assert.ok(b.pressure>.9,'the City exit must carry enough pressure to reproduce the bug')

  b.setWidePass(true)
  const events=[]
  for(let i=0;i<30;i++){
    const revision=b.revision
    const resize=b.sample(dt,true,maximum)
    if(b.revision!==revision)events.push([i+1,b.reason,resize,b.capped,b.scale(maximum)])
  }
  assert.deepEqual(events,[
    [7,'uncap',false,false,.8],
    [24,'reserve',true,false,.8*.86]
  ],'measure the new pass first and try the smaller buffer uncapped')
})

test('wide Auto recovers a usable refresh after repeated whole-period deadline misses',()=>{
  function probe(refreshes,scope,hz=30){
    const p=new Pacer(),tick=1000/60,gaps=[]
    let now=1000,last=now
    p.due(now,hz,scope)
    for(let i=0;now<31000;i++){
      now+=tick*refreshes[i%refreshes.length]
      if(p.due(now,hz,scope)){
        if(now>5000)gaps.push(now-last)
        last=now
      }
    }
    return {draws:gaps.length,max:Math.max(...gaps),bypass:p.passthrough}
  }
  for(const [cycle,min] of [[[1,2,1,3],660],[[1,1,1,3],645]]){
    const wide=probe(cycle,'wide'),portrait=probe(cycle,true),manual=probe(cycle,false)
    assert.equal(wide.bypass,false,'arrival surplus must still be paced, not bypassed')
    assert.ok(wide.draws>=min&&wide.draws<=781)
    assert.ok(wide.draws>portrait.draws+120,'keep bounded phase after recurring congestion')
    assert.ok(wide.max<=portrait.max+.001,'additional draws must not increase the worst gap on these traces')
    assert.deepEqual(portrait,manual,'ordinary and explicit 30 retain their previous deadlines')
    assert.deepEqual(probe(cycle,'wide',60),probe(cycle,false,60),'a 60 cap is unaffected')
  }
  assert.deepEqual(probe([1,3,1],'wide'),probe([1,3,1],true),'do not change phase after a single miss')
  // Smooth 120 Hz callback recovery must not cause accumulated catch-up draws.
  const ten=new Pacer()
  let now=1000
  for(let n=0;n<200;n++)ten.due(now+=[1,2,1,3][n%4]*1000/60,30,'wide')
  now+=750
  assert.ok(ten.due(now,30,'wide'))
  assert.equal(ten.due(now,30,'wide'),false)
  let draws=0
  for(let i=0;i<1200;i++)draws+=+ten.due(now+=1000/120,30,'wide')
  assert.ok(draws>=299&&draws<=301)
})

test('Auto phone exits a cap that itself drops a recovered callback stream in every ride',()=>{
  const refreshes=[1,2,1,3], step=1000/60
  for(const scope of [true,'wide']){
    const b=new FrameBudget(),p=new Pacer(),maximum=scope==='wide'?2.52:0
    b.reset(0,.8)
    b.setWidePass(scope==='wide')
    let now=1000,lastDraw=now
    const frame=ms=>{
      now+=ms
      if(!p.due(now,b.capped?30:0,b.capped&&scope))return false
      const resize=b.sample(Math.min(.15,(now-lastDraw)/1000),true,maximum,true,p.callbackRate)
      lastDraw=now
      return {resize}
    }
    for(let i=0;i<30*25;i++)frame(40)
    assert(b.capped,'sustained slow rendering should reach the automatic cap')
    const before=[b.level,b.reserve,b.wideRelief]
    // Mode switch or interrupted callbacks discard the old Pacer bypass.
    frame(700)
    let uncapped=null,draws=0,n=0
    const start=now
    while(now-start<30000){
      const f=frame(step*refreshes[n++%refreshes.length])
      if(f&&now-start>=20000)draws++
      if(!b.capped&&uncapped===null){
        uncapped=now-start
        assert.equal(f.resize,false,'probe display rate at the existing render size')
      }
    }
    assert(uncapped!==null&&uncapped>=4400&&uncapped<=6000,scope+': usable callbacks should trigger a bounded probe')
    assert(draws>=340,scope+': keep the recovered 34-ish refreshes rather than dropping to 17–26 draws')
    assert(!b.capped)
    assert.deepEqual([b.level,b.reserve,b.wideRelief],before)
  }
})

test('Uncap evidence is recent, phone-only, and never an alternative to a fixed target',()=>{
  const p=new Pacer()
  let now=1000
  for(let i=0;i<100;i++)p.due(now+=1000/34,30,true)
  assert(p.callbackRate>=32)
  p.due(now+=700,30,true)
  assert.equal(p.callbackRate,0,'resume cannot reuse an old callback window')
  for(let i=0;i<100;i++)p.due(now+=1000/34,30,'wide')
  assert(p.callbackRate>=32)
  p.due(now+=1000/60,30,false)
  assert.equal(p.callbackRate,0,'fixed pacing does not retain the old guard evidence')

  for(const [cap,automatic,phone,arrival,frees] of [
    [60,true,true,25,false],[60,true,false,34,false],[60,true,true,34,true],
    [30,false,true,120,false],[60,false,true,120,false]
  ]){
    const b=new FrameBudget()
    b.reset(cap,.8)
    for(let i=0;i<750;i++)b.sample(1/25,automatic,0,phone,25)
    assert.equal(b.capped,automatic)
    let uncapped=false
    for(let i=0;i<17*24;i++){
      const before=b.capped
      b.sample(1/(b.capped?17:arrival),automatic,0,phone,arrival)
      uncapped||=before&&!b.capped
    }
    assert.equal(b.capped,automatic&&!frees)
    if(!automatic)assert(!b.capped&&b.target===cap)
    else assert.equal(uncapped,frees,'genuinely slow or unprotected callbacks cannot uncap')
  }
})

test('stock wide phone City measures its remaining material reserve before emergency pacing',()=>{
  const plan=renderPlan(detectDevice({userAgent:'Mozilla (iPhone)'}),'auto',normalizeGraphics({}))
  const maximum=renderCeiling(plan,'auto',3,896,414)
  for(const degraded of [27,18]){
    const before=new FrameBudget(),candidate=new FrameBudget()
    // Reproduce a phone already at the normal floor after a long ride.
    for(const budget of [before,candidate]){budget.reset(0,.8);budget.level=4}
    assert.ok(Math.abs(before.scale(maximum)-.8575)<1e-8)
    let changed=false
    for(let i=0;i<degraded*10;i++){
      before.sample(1/degraded,true,0,true,degraded)
      // Synthetic render-bound setup: only the smaller surface recovers.
      const available=candidate.reserve?48:degraded
      const resize=candidate.sample(1/available,true,maximum,true,available)
      if(resize){
        assert.equal(changed,false,'only one material reduction')
        assert.equal(candidate.capped,false,'sample the new surface before limiting draws')
        assert.equal(candidate.scale(maximum),.8)
        changed=true
      }
    }
    assert.ok(before.capped,'old City pipeline throttles at the larger surface')
    assert.equal(candidate.wideRelief,false,'City keeps the ordinary .8 floor')
    assert.ok(changed&&!candidate.capped,'enough render headroom preserves display pacing')
    for(let i=0;i<27*10;i++)assert.equal(candidate.sample(1/27,true,maximum,true,27),false)
    assert.ok(candidate.capped,'unchanged pressure after a useful resize still gets a real cap')
  }
})

test('stock landscape budget covers a wide high-density 1194×552 phone stage without affecting explicit settings',()=>{
  const ios=detectDevice({userAgent:'Mozilla (iPhone)'})
  const plan=renderPlan(ios,'auto',normalizeGraphics({}))
  const stage=[3,1194,552],pixels=1194*552,old=Math.sqrt(plan.cap/pixels)
  assert.ok(stockWidePhoneSurface(plan,...stage))
  const ceiling=renderCeiling(plan,'auto',...stage)
  assert.equal(ceiling,1.75)
  assert.ok(ceiling*ceiling*pixels<.79*old*old*pixels,'lose only the extra 3D pixel work')
  for(const [dpr,width,height,singleView=true,wide=false] of [
    [1,896,414,true,true],[3,1194,540,true,true],[3,1194,600],
    [3,1200,600,true,true],[3,1200,601],[1,1194,552],[3,860,552],
    [3,552,1194],[3,1194,552,false],[2,1180,820]
  ]){
    assert.equal(stockWidePhoneSurface(plan,dpr,width,height,singleView),wide,
      `${width}×${height} DPR ${dpr}, single view: ${singleView}`)
  }
  for(const [device,quality,overrides,singleView=true] of [
    [ios,'ultra',{aa:'fxaa'}],[ios,'high',{adaptiveQuality:false}],[ios,'auto',{adaptiveQuality:false}],
    [ios,'auto',{resolution:95}],[ios,'auto',{target:'60'}],[ios,'auto',{aa:'fxaa'}],
    [ios,'auto',{effects:'full'}],[ios,'auto',{reflections:'full'}],[ios,'auto',{shadows:'near'}],
    [ios,'auto',{saver:true}],[ios,'auto',{},false],[detectDevice(),'auto',{}]
  ]){
    const explicit=renderPlan(device,quality,normalizeGraphics(overrides))
    const hardware=Math.sqrt(explicit.cap/pixels)
    const expected=Math.min(3,explicit.scale,hardware)*explicit.resolution
    assert.equal(renderCeiling(explicit,quality,...stage,singleView),explicit.adaptiveQuality?expected:Math.min(expected,hardware))
    assert.equal(stockWidePhoneSurface(explicit,...stage,singleView),false)
  }
})

test('wide adaptive Ultra + FXAA at 36 FPS tries its last useful surface without pacing',()=>{
  const plan=renderPlan(detectDevice({userAgent:'iPhone'}),'ultra',normalizeGraphics({aa:'fxaa'}))
  const [width,height]=[1194,552],maximum=renderCeiling(plan,'ultra',3,width,height)
  const size=scale=>[Math.round(width*scale),Math.round(height*scale)]
  const wide=new FrameBudget(),ordinary=new FrameBudget()
  for(const b of [wide,ordinary]){b.reset(plan.target,.8);b.level=4;b.reserve=2}
  wide.setWidePass(true)
  assert.equal(plan.aa,'fxaa')
  assert.deepEqual(size(wide.scale(maximum)),[960,444])
  const synthetic=(b,frames)=>Array.from({length:frames},(_,i)=>
    Number(b.sample([1,2,2][i%3]/60,true,maximum))).reduce((a,b)=>a+b,0)
  assert.equal(synthetic(wide,100),0,'ignore the cooldown and a single slow measurement window')
  assert.equal(synthetic(wide,70),1)
  assert.deepEqual(size(wide.scale(maximum)),[826,382])
  assert.equal(synthetic(wide,650),0,'no pendulum or extra reductions once the last surface is in use')
  assert.equal(synthetic(ordinary,820),0,'ordinary/portrait pass geometry does not receive wide-only relief')
  assert.ok(!ordinary.capped&&!wide.capped,'keep every available refresh at 36 FPS')
  assert.equal(wide.reserve,2)
  assert.ok(wide.wideRelief)
  assert.ok(wide.setWidePass(false),'rotation clears the extra reduction immediately')
  assert.deepEqual(size(wide.scale(maximum)),[960,444])
})

test('final wide surface uses clipped sustained stalls, not one long callback or ordinary jitter',()=>{
  const width=1195,height=552
  const maximum=Math.sqrt(4200000/(width*height))
  function floor(wide=true,adaptive=true){
    const b=new FrameBudget()
    b.reset(0,.8,adaptive);b.level=4;b.reserve=2
    b.setWidePass(wide)
    return b
  }
  const sample=(b,gap,automatic=true)=>b.sample(Math.min(.1,gap),automatic,maximum,true,1/gap)
  const normal=floor()
  assert.equal(sample(normal,.438),false)
  assert.equal(normal.pressure,.08,'a single 438 ms gap contributes only the capped amount')
  for(let i=0;i<15;i++)assert.equal(sample(normal,1/60),false)
  assert.equal(normal.pressure,0)
  for(let i=0;i<26;i++){
    assert.equal(sample(normal,.061),false)
    for(let j=0;j<4;j++)assert.equal(sample(normal,1/60),false)
    assert.equal(normal.pressure,0,'healthy draws between stalls drain the pressure')
  }
  assert.ok(!normal.wideRelief)
  const handoff=floor()
  for(let i=0;i<12;i++)assert.equal(sample(handoff,.07),false)
  assert.ok(handoff.pressure>.8)
  handoff.setWidePass(false)
  assert.equal(handoff.pressure,0)
  handoff.setWidePass(true)
  for(let i=0;i<12;i++)assert.equal(sample(handoff,.07),false,'fresh pressure after leaving and re-entering wide mode')
  // Trace-shaped test, not a reconstruction of actual device callbacks.
  // The actual render clock clips each callback to 100 ms before sampling.
  const sustained=[...Array(19).fill(1/19),.438,...Array(32).fill((3.5-.438)/32)]
  const wide=floor(),ordinary=floor(false),locked=floor(true,false),fixed=floor(),minimum=floor()
  let elapsed=0,evidence=0
  const changes=[]
  for(const gap of sustained){
    elapsed+=gap
    evidence+=Math.min(.08,gap)
    if(sample(wide,gap)){
      assert.equal(wide.reason,'reserve')
      assert.equal(wide.capped,false,'take a fresh measurement rather than cap on the resize')
      assert.ok(evidence>1.15&&elapsed<2,'after sustained clipped evidence, before ordinary windows')
      changes.push([Math.round(width*wide.scale(maximum)),Math.round(height*wide.scale(maximum))])
    }
    assert.equal(sample(ordinary,gap),false)
    assert.equal(sample(locked,gap),false)
    assert.equal(sample(fixed,gap,false),false)
    assert.equal(minimum.sample(Math.min(.1,gap),true,.67,true,1/gap),false,'no resize at an already smaller ceiling')
  }
  assert.deepEqual(changes,[[826,382]],'one material resize, without further steps')
  assert.ok(wide.wideRelief)
  assert.ok(!ordinary.wideRelief&&!locked.wideRelief&&!fixed.wideRelief)
})

test('phone Saver preserves a usable 30 Hz callback train and returns to a 30 FPS ceiling on recovery',()=>{
  const saver=new Pacer(),strict=new Pacer()
  const plan=renderPlan(detectDevice({userAgent:'iPhone'}),'auto',normalizeGraphics({saver:true}))
  assert.equal(plan.target,30)
  let now=1000
  for(let i=0;i<60;i++){
    now+=1000/60
    saver.due(now,plan.target,'saver')
    strict.due(now,30)
  }
  let available=0,saved=0,strictDraws=0,maxGap=0,prev=0
  // A 33.3ms mean isn't a regular 33.3ms clock: alternating one and three
  // refreshes used to make each draw skip one of the browser's callbacks.
  for(let i=0;i<240;i++){
    now+=(i%2===0?1:3)*1000/60
    const a=saver.due(now,plan.target,'saver'),b=strict.due(now,30)
    if(i<80)continue
    available++
    if(b)strictDraws++
    if(a){if(prev)maxGap=Math.max(maxGap,now-prev);prev=now;saved++}
  }
  assert.equal(saved,available)
  assert.ok(strictDraws<=available*.6)
  assert.ok(maxGap<=50.001)
  for(const panel of [32,48,60,90,120]){
    let count=0,start=now
    for(let i=0;i<panel*6;i++){
      now+=1000/panel
      if(saver.due(now,plan.target,'saver')&&now-start>2000.0001)count++
    }
    assert.ok(count>=116&&count<=122,`display recovers to ${panel} Hz; Saver submitted ${count} draws`)
  }
})
