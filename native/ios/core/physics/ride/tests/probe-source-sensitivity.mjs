// Diagnostic ONLY. Reproduce conditioning using two copies of the SAME
// pinned original JS vehicle, never change the qualification oracle or
// native gate. The deliberate perturbations are not production physics.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274',sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const input=process.argv[2],sweep=process.argv[3]==='--sweep',panel=process.argv[3]==='--panel',outlier=process.argv[3]==='--outlier',panelPath=process.argv[4]
assert(input&&(!process.argv[3]||sweep||panel||outlier)&&(!panelPath||panel),'usage: probe-source-sensitivity.mjs oracle.json [--sweep | --panel output.json | --outlier]')
const oracle=JSON.parse(await readFile(input,'utf8'))
assert.equal(oracle.sourceRevision,sourceRevision)
const trace=oracle.scenarios.find(s=>s.vehicleID===1&&s.handling==='pro'&&s.kind==='rail-scrapes')
assert(trace&&trace.steps.length===963)
let revision=sourceRevision
try{git('cat-file','-e',revision+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),sourceTree)
const dir=await mkdtemp(join(tmpdir(),'source-sensitivity-'))
try{
  const archive=join(dir,'oracle.tar')
  git('archive','--format=tar','-o',archive,revision,'src');execFileSync('tar',['-xf',archive,'-C',dir]);await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(dir,'src',path)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{stepSeconds},{setWeather},{railReach}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('physics/version.js'),load('conditions.js'),load('physics/collision.js')])
  function fresh(id=1,handling='pro'){const g=new Drift(668,id);assert(startPass(g,'practice',1,{index:0,preset:handling}));setWeather(g,'clear');return g}
  function apply(g,cmd){if(activatePass(g,cmd)){g.step(stepSeconds,passCommand(g,cmd));stepPass(g)}}
  // IEEE754 next adjacent number, no injected larger arithmetic drift.
  const bits=new ArrayBuffer(8),values=new Float64Array(bits),words=new BigUint64Array(bits)
  const adjacent=(x,sign)=>{assert(Number.isFinite(x)&&x!==0);values[0]=x;words[0]+=BigInt(x>0?sign:-sign);return values[0]}
  const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
  function run(at,field,sign){
    const g=fresh();let firstTorqueGate=null,firstDiscrete=null,at359=null,initialDelta=0
    const maxima={torque:0,station:0,lateral:0,forwardSpeed:0,sideSpeed:0,yawRadians:0}
    for(let i=0;i<trace.steps.length;i++){
      const p=g.player,d=p.dynamics,t=trace.steps[i]
      if(i===at){
        const object=field.startsWith('d.')?d:p,key=field.replace('d.',''),old=object[key]
        if(!Number.isFinite(old)||old===0)return null
        object[key]=adjacent(old,sign);initialDelta=object[key]-old
      }
      apply(g,t.command)
      const e=t.expected.ground,m=e.motion,expectedTorque=e.drivetrain.torque,torque=d.torque-expectedTorque
      const fields={torque,station:p.s-m.s,lateral:p.x-m.x,forwardSpeed:p.v-m.v,sideSpeed:p.vx-m.vx,yawRadians:angle(p.yaw-m.yaw)}
      for(const [key,value] of Object.entries(fields))maxima[key]=Math.max(maxima[key],Math.abs(value))
      const discrete={hits:g.hits!==t.expected.history.hits,contact:(p.railGap===0)!==(t.expected.history.railGap===0),
        gear:p.gear!==e.drivetrain.gear,recovery:!!d.recovering!==m.recovering}
      if(Object.values(discrete).some(Boolean)&&firstDiscrete===null)firstDiscrete={command:i,fields:discrete}
      if(firstTorqueGate===null&&Math.abs(torque)>Math.max(1e-7,Math.abs(expectedTorque)*2e-10))firstTorqueGate={command:i,torqueDelta:torque}
      if(i===359)at359=torque
      if(at===-1){assert(Object.values(fields).every(x=>x===0),`Baseline exact source mismatch ${i}; regenerate oracle on this host`);assert(!Object.values(discrete).some(Boolean))}
    }
    return {command:at,field,sign,initialDelta,firstTorqueGate,maxima,firstDiscrete,torqueDeltaAt359:at359}
  }
  if(!panel&&!outlier){
  run(-1,'v',1)
  console.log(JSON.stringify({diagnostic:'same-source-one-ULP',sourceRevision,baseline:'exact',targeted:run(250,'v',1),
    alternatives:[run(250,'yaw',1),run(277,'d.yawRate',-1),run(279,'d.yawRate',-1)]}))
  function stepProbe(at,epsilon){
    const g=fresh()
    for(let i=0;i<=at;i++){if(i===at)g.player.dynamics.rearWheel+=epsilon;apply(g,trace.steps[i].command)}
    return {torque:g.player.dynamics.torque,wheel:g.player.dynamics.rearWheel,forwardSpeed:g.player.v,sideSpeed:g.player.vx}
  }
  const localSensitivity=[350,357,358,359,363].map(command=>{
    const h=1e-6,a=stepProbe(command,-h),b=stepProbe(command,h)
    return {command,h,...Object.fromEntries(Object.keys(a).map(k=>['d'+k+'ByRearWheel',(b[k]-a[k])/(2*h)]))}
  })
  console.log(JSON.stringify({diagnostic:'same-source-local-sensitivity',localSensitivity}))
  if(sweep){
    const rows=[]
    for(const at of [4,20,50,100,130,150,200,250,277,279,290,300,301,325,345,346,350,355])
      for(const field of ['v','vx','yaw','rpm','d.rearWheel','d.turbo','d.frontFlex','d.rearFlex','d.yawRate','d.frontLoad'])
        for(const sign of [-1,1]){const result=run(at,field,sign);if(result)rows.push(result)}
    console.log(JSON.stringify({diagnostic:'same-source-sweep',perturbations:rows.length,torqueGateBreaches:rows.filter(r=>r.firstTorqueGate).length,
      discreteMismatches:rows.filter(r=>r.firstDiscrete).length,largestTorque:rows.sort((a,b)=>b.maxima.torque-a.maxima.torque).slice(0,4)}))
  }
  }
  if(panel){
    // Fixed panel independent of native failures or desired thresholds. The
    // same command indices, original state fields and ±1 ULP perturbations
    // are offered to every scenario; inapplicable/out-of-range/zero values
    // are counted as skips, never replaced with more favorable candidates.
    const slots=[16,64,128,192,256,320,384,512,768]
    const fields=['v','vx','yaw','rpm','d.frontWheel','d.rearWheel','d.yawRate','d.frontFlex','d.rearFlex','d.frontLoad','d.rearLoad','d.turbo']
    const signs=[-1,1]
    const labels=['worldPositionMetres','worldVelocityMetresPerSecond','stationMetres','lateralMetres','forwardSpeed','sideSpeed',
      'roadYawRadians','worldYawRadians','yawRate','wheelFrontMetresPerSecond','wheelRearMetresPerSecond','torqueNewtonMetres','axleTorqueNewtonMetres','rpm']
    const observed=g=>{
      const p=g.player,d=p.dynamics,theta=g.course.heading(p.s),point=g.course.point(g.course.station(p.s),p.x,{})
      return {s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,worldYaw:angle(theta+p.yaw),world:[point.x,point.y+(p.airY||0),point.z],
        worldVelocity:[p.v*Math.sin(theta)+p.vx*Math.cos(theta),-p.v*Math.cos(theta)+p.vx*Math.sin(theta)],
        yawRate:d.yawRate,wheelFront:d.frontWheel,wheelRear:d.rearWheel,torque:d.torque,axleTorque:d.axleTorque,rpm:p.rpm,
        gear:p.gear,empty:p.empty,recovering:!!d.recovering,hits:g.hits}
    }
    function terminal(g,beforeS,preRail){
      const p=g.player,d=p.dynamics
      if(beforeS>0&&(p.reverseSpeed>0||p.s<beforeS))return 'unsupportedReverse'
      // Actual source guardrail observer sees after passCrest, including a
      // takeoff that might already have landed by the end of that tick.
      if(preRail?.airborne||p.airborne||p.airY!==0||p.airV!==0||d.touchSpeed!==0||d.landing!==0||d.preLanding!==0||d.airTime!==0||d.flightRate!==0)return 'unsupportedTakeoff'
      if(p.tumbleRoll!==0||p.tumblePitch!==0||d.bankRate!==0||d.endRate!==0)return 'unsupportedBody'
      return null
    }
    function simulate(scenario,perturbation=null,reference=null){
      const g=fresh(scenario.vehicleID,scenario.handling),originalGuardrail=g.guardrail
      let touch=false,hit=false,preRail=null
      g.guardrail=function(fromX){
        preRail={airborne:this.player.airborne}
        const before=this.hits;touch=originalGuardrail.call(this,fromX);hit=this.hits!==before;return touch
      }
      const rows=[],contactTimes=[],hitTimes=[],maxima=Object.fromEntries(labels.map(k=>[k,0])),discreteMismatches=[]
      let initialDelta=null,firstTorqueGate=null,stop=null,commonTicks=0,skip=null
      for(let i=0;i<scenario.steps.length;i++){
        const test=scenario.steps[i],p=g.player,d=p.dynamics,beforeS=p.s
        if(perturbation?.command===i){
          const object=perturbation.field.startsWith('d.')?d:p,key=perturbation.field.replace('d.',''),old=object[key]
          if(!Number.isFinite(old)||old===0){skip='zero-or-nonfinite';break}
          const value=adjacent(old,perturbation.sign);object[key]=value;initialDelta=value-old
        }
        touch=hit=false;preRail=null;apply(g,test.command)
        const actualStop=terminal(g,beforeS,preRail)
        if(actualStop){stop={disposition:actualStop,command:i,stationBefore:beforeS};break}
        const row={...observed(g),contact:touch,newHit:hit,tick:g.pass.ticks,started:g.pass.started}
        if(touch)contactTimes.push(i)
        if(hit)hitTimes.push(i)
        rows.push(row)
        if(!reference){
          const e=test.expected.ground,m=e.motion
          assert.equal(test.receipt.disposition==='advanced',g.pass.started)
          assert.deepEqual([row.s,row.x,row.v,row.vx,row.yaw,row.torque,row.axleTorque,row.wheelFront,row.wheelRear,row.rpm,row.gear,row.recovering,row.hits],
            [m.s,m.x,m.v,m.vx,m.yaw,e.drivetrain.torque,e.drivetrain.axleTorque,m.frontWheel,m.rearWheel,e.drivetrain.rpm,e.drivetrain.gear,m.recovering,test.expected.history.hits],
            `Source baseline mismatch ${scenario.vehicleID}/${scenario.handling}/${scenario.kind} command ${i}; regenerate oracle on this host`)
          assert.equal(touch,test.receipt.rail?.touched??false);assert.equal(hit,test.receipt.rail?.newHit??false)
        }else if(reference.rows[i]){
          const e=reference.rows[i]
          const values={worldPositionMetres:Math.hypot(...row.world.map((v,k)=>v-e.world[k])),worldVelocityMetresPerSecond:Math.hypot(...row.worldVelocity.map((v,k)=>v-e.worldVelocity[k])),
            stationMetres:Math.abs(row.s-e.s),lateralMetres:Math.abs(row.x-e.x),forwardSpeed:Math.abs(row.v-e.v),sideSpeed:Math.abs(row.vx-e.vx),
            roadYawRadians:Math.abs(angle(row.yaw-e.yaw)),worldYawRadians:Math.abs(angle(row.worldYaw-e.worldYaw)),yawRate:Math.abs(row.yawRate-e.yawRate),
            wheelFrontMetresPerSecond:Math.abs(row.wheelFront-e.wheelFront),wheelRearMetresPerSecond:Math.abs(row.wheelRear-e.wheelRear),
            torqueNewtonMetres:Math.abs(row.torque-e.torque),axleTorqueNewtonMetres:Math.abs(row.axleTorque-e.axleTorque),rpm:Math.abs(row.rpm-e.rpm)}
          for(const [k,v] of Object.entries(values))maxima[k]=Math.max(maxima[k],v)
          const mismatches=['tick','started','gear','empty','recovering','hits','contact','newHit'].filter(k=>row[k]!==e[k])
          if(mismatches.length)discreteMismatches.push({command:i,fields:mismatches})
          if(firstTorqueGate===null&&values.torqueNewtonMetres>Math.max(1e-7,Math.abs(e.torque)*2e-10))firstTorqueGate={command:i,torqueDelta:row.torque-e.torque}
          commonTicks++
        }
      }
      if(skip)return {skip}
      if(!stop)stop={disposition:'traceEnd',command:scenario.steps.length}
      if(!reference){
        const last=scenario.steps.at(-1).receipt.disposition
        assert.equal(stop.disposition,last==='advanced'?'traceEnd':last,'Baseline terminal disposition')
        assert.equal(stop.command,last==='advanced'?scenario.steps.length:scenario.steps.length-1,'Baseline terminal timing')
        return {rows,contactTimes,hitTimes,stop,admittedTicks:g.pass.ticks-(stop.disposition==='traceEnd'?0:1)}
      }
      const timeline=(a,b)=>{const n=Math.min(a.length,b.length);let maxPairedShift=0;for(let i=0;i<n;i++)maxPairedShift=Math.max(maxPairedShift,Math.abs(a[i]-b[i]));return {same:a.length===b.length&&a.every((x,i)=>x===b[i]),countDelta:b.length-a.length,maxPairedShift,unpaired:Math.abs(a.length-b.length)}}
      return {perturbation,initialDelta,commonCommands:commonTicks,admittedTicks:g.pass.ticks-(stop.disposition==='traceEnd'?0:1),
        maxima,firstTorqueGate,discreteMismatches,contactTimes,hitTimes,stop,
        contactsCompared:timeline(reference.contactTimes,contactTimes),hitsCompared:timeline(reference.hitTimes,hitTimes),
        terminalCompared:{same:reference.stop.disposition===stop.disposition&&reference.stop.command===stop.command,commandDelta:stop.command-reference.stop.command,dispositionChanged:stop.disposition!==reference.stop.disposition}}
    }
    const reports=[]
    for(const scenario of oracle.scenarios){
      const reference=simulate(scenario),runs=[],skips={outsideTrace:0,zeroOrNonfinite:0}
      for(const command of slots)for(const field of fields)for(const sign of signs){
        if(command>=reference.stop.command){skips.outsideTrace++;continue}
        const result=simulate(scenario,{command,field,sign},reference)
        if(result.skip)skips.zeroOrNonfinite++;else runs.push(result)
      }
      const maxima=Object.fromEntries(labels.map(k=>[k,Math.max(0,...runs.map(r=>r.maxima[k]))]))
      const summary={scenario:`${scenario.vehicleID}/${scenario.handling}/${scenario.kind}`,runs:runs.length,skips,maxima,
        torqueGateBreaches:runs.filter(r=>r.firstTorqueGate).length,
        discreteMismatchRuns:runs.filter(r=>r.discreteMismatches.length).length,
        discreteFields:Object.fromEntries([...new Set(runs.flatMap(r=>r.discreteMismatches.flatMap(m=>m.fields)))].sort().map(k=>[k,runs.filter(r=>r.discreteMismatches.some(d=>d.fields.includes(k))).length])),
        contactTimelineMismatch:runs.filter(r=>!r.contactsCompared.same).length,hitTimelineMismatch:runs.filter(r=>!r.hitsCompared.same).length,
        maxContactCountDelta:Math.max(0,...runs.map(r=>Math.abs(r.contactsCompared.countDelta))),maxHitCountDelta:Math.max(0,...runs.map(r=>Math.abs(r.hitsCompared.countDelta))),
        maxPairedContactTimingDelta:Math.max(0,...runs.map(r=>r.contactsCompared.maxPairedShift)),maxPairedHitTimingDelta:Math.max(0,...runs.map(r=>r.hitsCompared.maxPairedShift)),
        terminalMismatch:runs.filter(r=>!r.terminalCompared.same).length,terminalKindMismatch:runs.filter(r=>r.terminalCompared.dispositionChanged).length,
        maxTerminalCommandDelta:Math.max(0,...runs.map(r=>Math.abs(r.terminalCompared.commandDelta))),
        baseline:{admittedTicks:reference.admittedTicks,contacts:reference.contactTimes.length,hits:reference.hitTimes.length,stop:reference.stop}}
      reports.push({summary,reference:{admittedTicks:reference.admittedTicks,contactTimes:reference.contactTimes,hitTimes:reference.hitTimes,stop:reference.stop},runs})
      console.log(JSON.stringify({diagnostic:'fixed-source-panel',...summary}))
    }
    const all=reports.flatMap(r=>r.runs),totals={runs:all.length,scenarios:reports.length,slots,fields,signs,
      maxima:Object.fromEntries(labels.map(k=>[k,Math.max(...all.map(r=>r.maxima[k]))])),
      torqueGateBreaches:all.filter(r=>r.firstTorqueGate).length,discreteMismatchRuns:all.filter(r=>r.discreteMismatches.length).length,
      contactTimelineMismatch:all.filter(r=>!r.contactsCompared.same).length,hitTimelineMismatch:all.filter(r=>!r.hitsCompared.same).length,
      terminalMismatch:all.filter(r=>!r.terminalCompared.same).length,terminalKindMismatch:all.filter(r=>r.terminalCompared.dispositionChanged).length,
      maxContactCountDelta:Math.max(...all.map(r=>Math.abs(r.contactsCompared.countDelta))),maxHitCountDelta:Math.max(...all.map(r=>Math.abs(r.hitsCompared.countDelta))),
      maxPairedContactTimingDelta:Math.max(...all.map(r=>r.contactsCompared.maxPairedShift)),maxPairedHitTimingDelta:Math.max(...all.map(r=>r.hitsCompared.maxPairedShift)),
      maxTerminalCommandDelta:Math.max(...all.map(r=>Math.abs(r.terminalCompared.commandDelta)))}
    if(panelPath)await writeFile(panelPath,JSON.stringify({schemaVersion:1,sourceRevision,totals,reports}))
    console.log(JSON.stringify({diagnostic:'fixed-source-panel-totals',...totals}))
  }
  if(outlier){
    // Follow-up to the fixed panel's worst wrapped-yaw case, not a change
    // to the panel membership or the strict threshold. Retain the actual
    // source decisions before/after the +/-pi stationary recovery branch.
    const sample=g=>{const p=g.player,d=p.dynamics,h=g.course.heading(p.s),c=Math.cos(h),s=Math.sin(h);return {
      s:p.s,x:p.x,v:p.v,vx:p.vx,speed:Math.hypot(p.v,p.vx),yaw:p.yaw,worldYaw:angle(h+p.yaw),heading:p.heading,yawRate:d.yawRate,recovering:!!d.recovering,
      worldVelocity:[p.v*s+p.vx*c,-p.v*c+p.vx*s],railGap:p.railGap??null,hits:g.hits}}
    const observe=g=>{
      const original=g.guardrail;g.guardrail=function(fromX){
        const p=this.player,depth=Math.abs(p.x)+railReach(Math.cos(p.yaw),Math.sin(p.yaw))-g.course.halfWidth,before=this.hits
        const touched=original.call(this,fromX);this.witness={depth,touched,newHit:this.hits!==before};return touched
      };return g
    }
    const a=observe(fresh()),b=observe(fresh());let maximum=null,firstYaw=null,initialDelta=0
    const specific=[]
    for(let i=0;i<trace.steps.length;i++){
      if(i===64){const old=b.player.v;b.player.v=adjacent(old,-1);initialDelta=b.player.v-old}
      const priorA=sample(a),priorB=sample(b);apply(a,trace.steps[i].command);apply(b,trace.steps[i].command)
      const afterA=sample(a),afterB=sample(b)
      const circularYawError=Math.abs(angle(afterB.worldYaw-afterA.worldYaw))
      const velocityError=Math.hypot(...afterB.worldVelocity.map((v,k)=>v-afterA.worldVelocity[k]))
      const row={command:i,circularYawError,velocityError,priorA,priorB,afterA,afterB,railA:a.witness??null,railB:b.witness??null}
      if(!maximum||circularYawError>maximum.circularYawError)maximum=row
      if(!firstYaw&&circularYawError>.01)firstYaw=row
      if([346,347,391,453].includes(i))specific.push(row)
    }
    console.log(JSON.stringify({diagnostic:'same-source-outlier-witness',perturbation:{command:64,field:'v',sign:-1,initialDelta},firstYaw,maximum,specific}))
  }
  console.log('DIAGNOSTIC ONLY: Original source sensitivity is not a native qualification pass. Strict verification is unchanged.')
}finally{await rm(dir,{recursive:true,force:true})}
