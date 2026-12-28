// Execute the actual, unchanged standalone web game, not a second copy of the pure-roll equations.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274', tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const output=process.argv[2];assert(output&&process.argv.length===3)
let rev=pin
try {git('cat-file','-e',pin+'^{commit}')} catch {rev='HEAD'}
assert.equal(git('rev-parse',rev+':src'),tree,'Unqualified source tree')
const dir=await mkdtemp(join(tmpdir(),'ios-tilted-'))
try {
  const archive=join(dir,'src.tar')
  git('archive','-o',archive,rev,'src');execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=(p)=>import(pathToFileURL(join(dir,'src',p)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds,ruleset}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js')])
  const cmd=(steer=0,throttle=0,brake=0,handbrake=0)=>({steer,throttle,brake,handbrake,nitro:false})
  const assist=p=>({wheelAngle:p.dynamics.wheelAngle,steer:p.steer,boost:p.boost,brake:p.brake,handbrake:p.handbrake,nitro:p.nitro,tank:p.tank,empty:p.empty})
  const drive=p=>{const d=p.dynamics;return {rpm:p.rpm,gear:p.gear,shift:p.shift,turbo:d.turbo,torque:d.torque,axleTorque:d.axleTorque,overrun:d.overrun}}
  const suspension=p=>{const d=p.dynamics;return {
    roll:p.roll,rollRate:p.rollRate,pitch:p.pitch,pitchRate:p.pitchRate,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,airPitch:p.airPitch,
    deflection:d.deflection,heaveRate:d.heaveRate,touchSpeed:d.touchSpeed,airTime:d.airTime,flightAngle:d.flightAngle,flightRate:d.flightRate,bankRate:d.bankRate,
    endRate:d.endRate,wheelImpulse:d.wheelImpulse,preLanding:d.preLanding,landing:d.landing,gradeForce:d.gradeForce,support:d.support,
    frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer}}
  const scrub=p=>{const d=p.dynamics;return {frontFlex:d.frontFlex,rearFlex:d.rearFlex,frontSlide:d.frontSlide,rearSlide:d.rearSlide}}
  const force=p=>{const d=p.dynamics;return {front:{fx:d.frontFx,fy:d.frontFy,limit:d.frontLimit,slip:d.frontSlip,longSlip:d.frontLongSlip},
    rear:{fx:d.rearFx,fy:d.rearFy,limit:d.rearLimit,slip:d.rearSlip,longSlip:d.rearLongSlip},ax:d.ax,ay:d.ay}}
  function capture(g){const p=g.player,d=p.dynamics,pass=g.pass;return {ground:{vehicleID:p.variant,handling:g.handling,tick:pass.ticks,
    motion:{v:p.v,vx:p.vx,x:p.x,s:p.s,yaw:p.yaw,heading:p.heading,slip:p.slip,longitudinal:d.longitudinal,lateral:d.lateral,frontWheel:d.frontWheel,rearWheel:d.rearWheel,yawRate:d.yawRate,recovering:!!d.recovering},
    assists:assist(p),drivetrain:drive(p),suspension:suspension(p),scrub:scrub(p),force:force(p)},
    history:{started:pass.started,ticks:pass.ticks,time:g.time,reverseHold:p.reverseHold??0,reverseSpeed:p.reverseSpeed??0,
      hits:g.hits,cooldown:g.cooldown,impactPeak:g.impactPeak,impact:p.impact,impactSpeed:p.impactSpeed,railGap:p.railGap??null},crest:{airborne:p.airborne,airY:p.airY,airV:p.airV,landings:p.landings}}}
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
  const {endTouches}=await load('physics/endwise.js')
  const {rollBodyContact}=await load('physics/roll-contact.js')
  const {tireSupport}=await load('physics/air-chassis.js')
  function run(name) {
    const make=()=>{const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear');return g}
    const g=make(),twin=make(),rows=[];let landings=0,air=0,airRail=0,body=0,early=0,firstLift=0,firstLanding=0,maxRoll=0
    const guardrail=g.guardrail;let beforeRail,rail,landingProof
    g.guardrail=function(fromX){beforeRail=capture(this);const hits=this.hits;const touched=guardrail.call(this,fromX);rail={touched,newHit:this.hits!==hits};return touched}
    const award=g.award;g.award=function(...args){landingProof=args[2]??null;const before=capture(this),r=award.apply(this,args);assert.deepEqual(capture(this),before);return r}
    const long=name==='guided-full'
    for(let i=0;i<(long?8000:520);i++) {
      const p=g.player,d=p.dynamics
      const before=capture(g),wasAir=p.airborne,bodyEntry=!wasAir&&(p.tumbleRoll!==0||d.bankRate!==0)
      let command={...cmd(0,1),nitro:true}
      if(long){
        const speed=Math.max(9,p.v),rate=(g.course.curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
        const angle=rate*(g.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
        const rack=g.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
        command.steer=clamp(angle/rack,-1,1)
      } else {
        const sign=name.startsWith('left')?-1:1,physical=name.includes('physical')
        const magnitude=name.includes('soft')?.12:name.includes('hard')?.6:physical?1:0
        if(i>=(physical?310:300)&&i<360)command.steer=sign*magnitude
        if(!physical&&wasAir&&i>=360)command=cmd(0,0,1)
        if(landings&&!physical)command=cmd(0,0,.3)
      }
      landingProof=null
      for(const driver of [g,twin]){assert(activatePass(driver,command));driver.step(stepSeconds,passCommand(driver,command));stepPass(driver)}
      assert.deepEqual(g.player,twin.player);assert.deepEqual(capture(g),capture(twin));assert.deepEqual(g.judge,twin.judge);assert.equal(g.score,twin.score)
      assert.equal(p.tumblePitch,0);assert.equal(d.endRate,0)
      if(!wasAir&&p.airborne&&firstLift===0)firstLift=i+1
      let rawLanding=null
      if(wasAir&&!p.airborne){
        assert(landingProof);landings++;if(firstLanding===0)firstLanding=i+1
        const rawY=before.crest.airY+g.course.height(before.ground.motion.s)-g.course.height(p.s)+(before.crest.airV-.5*9.81*stepSeconds)*stepSeconds
        rawLanding={height:rawY,proof:landingProof}
        if(rawY>0){assert(p.tumbleRoll!==0);early++}
      }
      if(p.airborne)air++
      if(beforeRail.crest.airborne&&rail.touched)airRail++
      if(bodyEntry)body++
      maxRoll=Math.max(maxRoll,Math.abs(p.tumbleRoll))
      rows.push({command,expected:capture(g),beforeRail,rail,bodyEntry,rawLanding})
      if(long&&p.s>2400)break
    }
    assert.equal(firstLift,321);assert(firstLanding>0)
    if(long){assert(rows.at(-1).expected.ground.motion.s>2400);assert(landings===5&&early>0&&airRail>0&&body>0);assert(rows.some((r,i)=>i===2614&&r.rawLanding?.height>0))}
    else if(name==='straight'){assert(maxRoll===0&&body===0&&airRail===0)}
    else {assert(maxRoll>0&&body>0)}
    return {name,rows,landings,air,airRail,body,early,firstLift,firstLanding,maxRoll}
  }
  // Pure numerical boundary controls use the exact original helpers, not a
  // second model: prove the low-side contact and support/friction behavior
  // independently of the full actual input-driven traces.
  const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear')
  const stock=g.setup
  const contacts=[]
  for(const a of [0,.001,-.001,.38148189326056836,-.38148189326056836,Math.PI/2,-Math.PI/2,Math.PI,-Math.PI]){
    const p={tumbleRoll:a,tumblePitch:0}
    const c=Math.cos(a),r=Math.sin(a),h=c>0?stock.cgHeight:1.28-stock.cgHeight
    const cap=Math.sqrt((.5*stock.track)**2*r*r+h*h*c*c)-stock.cgHeight
    for(const height of [-.01,0,Math.max(1e-12,cap-1e-10),Math.max(1e-12,cap+1e-10),.3])for(const closing of [-1,0,2])
      contacts.push({a,height,closing,touches:endTouches(p,stock,height,closing,true)})
  }
  const bodies=[]
  for(const v of [
    [0,2,1,-1,1,1],[.001,.005,14,-.2,2,1],
    [.381,-1.45,46,-1.58,2,1],[-.381,1.45,46,1.58,2,1],
    [.8,2,3,-4,0,1],[1.2,-2,0,0,2,.75],[Math.PI-.03,.45,10,-8,1,1],
    [-Math.PI+.03,-.45,10,8,1,1],[Math.PI/2,1.5,5,3,1,1],[-Math.PI/2,-1.5,5,-3,1,1],
  ]){
    const [a,rate,u,w,support,grip]=v,p={tumbleRoll:a,tumblePitch:0,dynamics:{bankRate:rate,support}}
    const m=rollBodyContact(p,stock,{grip},stepSeconds,u,w,1-tireSupport(a,0))
    bodies.push({a,rate,u,w,support,grip,expectedU:m.u,expectedW:m.w,expectedRoll:p.tumbleRoll,expectedRate:p.dynamics.bankRate})
  }
  // Diagnostic-only words from this exact Node host; preserve all actual
  // trajectory comparisons and the unchanged strict tolerance. JSON decimal
  // conversion cannot explain these independently captured primitive words.
  const mathRuntime = `${process.platform}/${process.arch} Node ${process.version} V8 ${process.versions.v8}`
  const mathProbes=[]
  const words=new DataView(new ArrayBuffer(8))
  const hex=x=>{words.setFloat64(0,x);return words.getBigUint64(0).toString(16).padStart(16,'0')}
  const bits=n=>{words.setBigUint64(0,n);return words.getFloat64(0)}
  const probe=(op,a,b=0)=>{
    const result=op==='cube'?a**3:op==='atan2'?Math.atan2(a,b):op==='hypot'?Math.hypot(a,b):Math[op](a)
    mathProbes.push({op,a:hex(a),b:hex(b),expected:hex(result)})
  }
  for(const a of [0,-0,1e-10,-1e-10,bits(0x3fc0436531b767c8n),.028,.38148189326056836,-.38148189326056836,Math.PI/2,Math.PI,-Math.PI,128,-128]){
    for(const op of ['sin','cos','atan'])probe(op,a)
    probe('atan2',a,1);probe('hypot',a,.028)
  }
  for(const a of [-30/120,-22/120,-32/120,-26/120,-18/120,-12/120,-4.7/120])probe('exp',a)
  // Deterministic near-road-angle, body angle, tyre and damping domains.
  let seed=0x8c4de36an
  const rnd=()=>{seed=(seed*1664525n+1013904223n)&0xffffffffn;return Number(seed)/2**32}
  for(let i=0;i<512;i++){
    const a=256*rnd()-128,b=120*rnd()-60
    for(const op of ['sin','cos','atan'])probe(op,a)
    probe('atan2',a,b);probe('hypot',a,b);probe('exp',-8*rnd());probe('cube',.2+.8*rnd())
  }
  const scenarios=['straight','left-soft','right-soft','left-hard','right-hard','left-physical','right-physical','guided-full'].map(run)
  await writeFile(output,JSON.stringify({pin,ruleset,scenarios,contacts,bodies,mathRuntime,mathProbes}))
  console.log('Pinned web pure-roll oracle:',scenarios.map(x=>`${x.name}:${x.rows.length} flights=${x.landings} airRail=${x.airRail} body=${x.body} early=${x.early} maxRoll=${x.maxRoll}`).join(', '))
} finally {await rm(dir,{recursive:true,force:true})}
