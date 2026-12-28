// Derive fixtures from the original committed solver. No duplicated tyre
// arithmetic in the oracle, no altered gameplay files, no device/network.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const generated=new URL('../StockPassTireData.generated.swift',import.meta.url)
const lockFile=new URL('tire-oracle-lock.json',import.meta.url)
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const action=process.argv[2],output=process.argv[3]
assert(['--check','--write'].includes(action)&&process.argv.length<5,'Use --check or --write [output.json]')
let revision=sourceRevision
try{git('cat-file','-e',revision+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),sourceTree,'Missing exact pinned source tree; fetch '+sourceRevision)
const dir=await mkdtemp(join(tmpdir(),'stock-tire-oracle-'))
try{
  const archive=join(dir,'oracle.tar')
  git('archive','--format=tar','-o',archive,revision,'src')
  execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(dir,'src','physics',path)).href)
  const [{profiles,getSetup},{stepSeconds,ruleset},{gravity},{tire}]=await Promise.all(
    ['profiles.js','version.js','suspension.js','tires.js'].map(load))
  assert.equal(gravity,9.81)
  assert.equal(stepSeconds,1/120)
  const stock=profiles.map((p,id)=>{
    const setup=getSetup(id,null)
    assert.deepEqual(setup,p)
    for(const key of ['compoundLong','compoundFront','compoundRear','proFrontFalloff','frontTireRate','rearTireRate','brakeGain'])
      assert.equal(setup[key],undefined,'Unsupported tuned field in stock '+key)
    return setup
  })
  assert.equal(stock.length,33)
  assert.equal(stock[31].name,'ZXC mobile')
  const required=['mass','frontWeight','driveFront','brakeBias','balance','diff','grip','radius','wheelbase']
  const fields=[...required,'rearDriveGrip','launchBite']
  for(const setup of stock)for(const key of required)assert(Number.isFinite(setup[key]),'Missing stock field '+key)
  const finite=x=>{assert.equal(typeof x,'number');assert(Number.isFinite(x));return String(x)}
  const rows=stock.map(setup=>'        StockPassTireProfile(name: '+JSON.stringify(setup.name)+', '+fields.map(key=>key+': '+finite(setup[key]??0)).join(', ')+', splitDrift: '+Boolean(setup.splitDrift)+', driftPack: '+Boolean(setup.driftPack)+')')
  const swift='// Generated from pinned getSetup(id, null). Do not hand-edit.\nenum StockPassTireData {\n'+
    '    static let sourceRevision = "'+sourceRevision+'"\n    static let ruleset = "'+ruleset+'"\n'+
    '    static let profiles: [StockPassTireProfile] = [\n'+rows.join(',\n')+'\n    ]\n}\n'
  // Execute the actual vehicle.js force span directly from the immutable
  // archive. It contains the two calls to tire() and exact body-axis combine.
  const vehicleSource=await readFile(join(dir,'src/physics/vehicle.js'),'utf8')
  const begin='  const b=setup.wheelbase*setup.frontWeight\n'
  const end='  const moment=a*frontY-b*d.rearFy+brakeMoment\n'
  assert.equal(vehicleSource.split(begin).length,2)
  assert.equal(vehicleSource.split(end).length,2)
  const span=vehicleSource.slice(vehicleSource.indexOf(begin),vehicleSource.indexOf(end)+end.length)
  assert(span.includes('tire(d,p,setup,road,true,u*c+side*s,side*c-u*s,dt,boostFront,burn)'))
  assert(span.includes('tire(d,p,setup,road,false,u,w-b*d.yawRate,dt,boostFront,burn)'))
  const forces=new Function('tire','d','p','setup','road','u','w','dt','boostFront','burn','holdAxle',span+'\nreturn moment;')
  const paths=['src/physics/tires.js','src/physics/vehicle.js','src/physics/profiles.js','src/physics/session.js','src/physics/damping.js','src/physics/suspension.js','src/physics/version.js']
  const lock=JSON.stringify({schemaVersion:1,sourceRevision,sourceTree,ruleset,
    sourceBlobs:Object.fromEntries(paths.map(path=>[path,git('rev-parse',revision+':'+path)])),
    vehicleForceSpanSHA256:sha(span),stockProfileSHA256:sha(swift)},null,2)+'\n'
  if(action==='--write'){
    await writeFile(generated,swift)
    await writeFile(lockFile,lock)
  }else{
    assert.equal(await readFile(generated,'utf8'),swift,'Stock tire profile data regenerated differently')
    assert.equal(await readFile(lockFile,'utf8'),lock,'Original source pin changed')
  }
  // Synthetic component input sequences, NOT full vehicle trajectories.
  // Real tyre memory advances through each sequence; body speed, loads,
  // torque and filtered pedals would be supplied by upstream components.
  const input=(setup,overrides={})=>({longitudinal:0,lateral:0,yawRate:0,wheelAngle:0,
    frontLoad:setup.mass*gravity*setup.frontWeight,rearLoad:setup.mass*gravity*(1-setup.frontWeight),
    transfer:0,axleTorque:0,overrun:0,boost:0,brake:0,handbrake:0,steer:0,grip:1,airborne:false,...overrides})
  const empty=()=>({wheel:0,flex:0,slide:0})
  const setLoad=(setup,normal,front,skew)=>({frontLoad:setup.mass*gravity*normal*front,rearLoad:setup.mass*gravity*normal*(1-front),transfer:setup.mass*gravity*normal*skew})
  function sequence(setup){
    const rows=[input(setup)]
    const add=values=>rows.push(input(setup,values))
    for(let i=0;i<14;i++)add({longitudinal:i/2,boost:1,axleTorque:3300,...setLoad(setup,1,.36,0)})
    for(let i=0;i<12;i++)add({longitudinal:15+i/2,lateral:4,yawRate:.6,wheelAngle:.26,steer:.6,boost:.72,axleTorque:2200,...setLoad(setup,1.3,.44,.28)})
    for(let i=0;i<8;i++)add({longitudinal:22,lateral:-4,yawRate:-.6,wheelAngle:-.25,steer:-.5,boost:.65,axleTorque:2600,grip:.62,...setLoad(setup,1.1,.52,-.30)})
    add({longitudinal:24,lateral:1e-10})
    add({longitudinal:24,lateral:-1e-10})
    for(let i=0;i<8;i++)add({longitudinal:22,boost:.24,axleTorque:180,grip:.8})
    for(let i=0;i<10;i++)add({longitudinal:18-i,lateral:.8,wheelAngle:.08,brake:.88,overrun:240,...setLoad(setup,1.45,.78,.12)})
    for(let i=0;i<8;i++)add({longitudinal:9-i/2,lateral:2,handbrake:1,boost:.5,axleTorque:800,grip:.65})
    // Real modern flight: no ground force but engine torque/braking changes
    // wheel speeds. Separate unloaded crest case is not treated as airborne.
    for(let i=0;i<5;i++)add({longitudinal:12,lateral:1,boost:.8,axleTorque:1400,airborne:true,...setLoad(setup,0,.5,0)})
    for(let i=0;i<12;i++)add({longitudinal:12,lateral:1,brake:1,handbrake:1,overrun:220,airborne:true,...setLoad(setup,0,.5,0)})
    add({longitudinal:10,lateral:2,...setLoad(setup,0,.5,0),boost:.7,axleTorque:1400})
    add({longitudinal:18,lateral:4,grip:0,boost:.3,axleTorque:900})
    add({longitudinal:18,lateral:3,...setLoad(setup,1,1,0)})
    add({longitudinal:18,lateral:-3,...setLoad(setup,1,0,0)})
    add({longitudinal:28,lateral:2,grip:2,...setLoad(setup,3,.945,.48),brake:.7})
    // Reproducible, bounded cross-product of inputs, signed body velocity
    // and both load-transfer directions. Signed tangent speeds can occur
    // during a spin, even when the pass itself cannot reverse station.
    let seed=0x9a137b01
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0;i<32;i++){
      const airborne=i%11===0
      add({longitudinal:rnd()*62-7,lateral:rnd()*15-7.5,yawRate:rnd()*2.2-1.1,wheelAngle:rnd()*1.1-.55,
        ...setLoad(setup,airborne?0:rnd()*2.9,.055+.89*rnd(),rnd()*.96-.48),
        boost:rnd(),brake:rnd(),handbrake:rnd(),steer:rnd()*2-1,grip:rnd()*2,axleTorque:rnd()*3200,overrun:rnd()*250,airborne})
    }
    return rows
  }
  const coverage={awd:0,rwd:0,driftPack:0,zxc:0,powered:0,braking:0,handbrake:0,transfer:0,steering:0,zeroSlip:0,tinySlip:0,
    flexReversal:0,scrubAttack:0,scrubRelease:0,airborne:0,airborneWheelChange:0,wheelLock:0,zeroLoadGround:0,oneAxleUnloaded:0,zeroGrip:0,proDifferences:0}
  const scenarios=[]
  for(const [vehicleID,setup] of stock.entries()){
    const inputs=sequence(setup)
    for(const handling of ['sport','pro','noobies']){
      const road={preset:handling==='noobies'?'sport':handling,grip:1}
      const initial={front:empty(),rear:empty()}
      let state=structuredClone(initial)
      const steps=[]
      for(const row of inputs){
        const p={boost:row.boost,brake:row.brake,handbrake:row.handbrake,steer:row.steer,airborne:row.airborne}
        const d={frontLoad:row.frontLoad,rearLoad:row.rearLoad,transfer:row.transfer,axleTorque:row.axleTorque,overrun:row.overrun,
          yawRate:row.yawRate,wheelAngle:row.wheelAngle,deflection:0,wheelImpulse:0,
          frontWheel:state.front.wheel,rearWheel:state.rear.wheel,frontFlex:state.front.flex,rearFlex:state.rear.flex,frontSlide:state.front.slide,rearSlide:state.rear.slide}
        road.grip=row.grip
        const yawMoment=forces(tire,d,p,setup,road,row.longitudinal,row.lateral,stepSeconds,undefined,0,()=>assert.fail('Burn path'))
        const memory=axle=>({wheel:d[axle+'Wheel'],flex:d[axle+'Flex'],slide:d[axle+'Slide']})
        const output=axle=>Object.fromEntries(['Fx','Fy','Limit','Slip','LongSlip'].map(k=>[k[0].toLowerCase()+k.slice(1),d[axle+k]]))
        const expected={front:memory('front'),rear:memory('rear')}
        const expectedForces={front:output('front'),rear:output('rear'),ax:d.ax,ay:d.ay,yawMoment}
        for(const axle of ['front','rear']){
          assert(Object.values(expected[axle]).every(Number.isFinite)&&Object.values(expectedForces[axle]).every(Number.isFinite))
          assert(Math.abs(expected[axle].wheel)<=500)
          const actual=expectedForces[axle],last=state[axle],next=expected[axle]
          if(actual.slip===0){coverage.zeroSlip++;assert.equal(next.flex,0);assert.equal(Math.abs(actual.fy),0)}
          if(Math.abs(actual.slip)>0&&Math.abs(actual.slip)<1e-9){coverage.tinySlip++;assert.notEqual(actual.fy,0)}
          if(actual.slip*last.flex<0){coverage.flexReversal++;assert(next.flex*actual.slip>=0)}
          if(next.slide>last.slide)coverage.scrubAttack++
          if(next.slide<last.slide)coverage.scrubRelease++
          if(row.airborne){coverage.airborne++;assert.equal(Math.abs(actual.fx),0);assert.equal(Math.abs(actual.fy),0);assert.equal(next.flex,0);if(next.wheel!==last.wheel)coverage.airborneWheelChange++}
          if(last.wheel!==0&&next.wheel===0&&(row.brake>0||row.handbrake>0))coverage.wheelLock++
          if(!row[axle+'Load']){assert.equal(Math.abs(actual.fx),0);assert.equal(Math.abs(actual.fy),0)}
          if(row.grip===0){assert.equal(Math.abs(actual.fx),0);assert.equal(Math.abs(actual.fy),0);coverage.zeroGrip++}
        }
        if(setup.driveFront!==0)coverage.awd++;else coverage.rwd++
        if(setup.driftPack)coverage.driftPack++
        if(setup.splitDrift)coverage.zxc++
        if(row.axleTorque>0)coverage.powered++
        if(row.brake>0)coverage.braking++
        if(row.handbrake>0)coverage.handbrake++
        if(row.transfer!==0)coverage.transfer++
        if(row.wheelAngle!==0)coverage.steering++
        if(!row.airborne&&!row.frontLoad&&!row.rearLoad)coverage.zeroLoadGround++
        if(Boolean(row.frontLoad)!==Boolean(row.rearLoad))coverage.oneAxleUnloaded++
        steps.push({input:row,expected,expectedForces})
        state=expected
      }
      scenarios.push({vehicleID,vehicleName:setup.name,handling,initial,steps})
    }
    const [sport,pro,noobies]=scenarios.slice(-3)
    assert.deepEqual(sport.steps,noobies.steps,'Noobies tire family differs from Sport')
    for(let i=0;i<sport.steps.length;i++)if(JSON.stringify(sport.steps[i].expectedForces)!==JSON.stringify(pro.steps[i].expectedForces))coverage.proDifferences++
  }
  assert(Object.values(coverage).every(n=>n>0),JSON.stringify(coverage))
  const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios}
  const bytes=JSON.stringify(result)
  if(output)await writeFile(output,bytes)
  console.log(JSON.stringify({scenarios:scenarios.length,ticks:scenarios.reduce((n,s)=>n+s.steps.length,0),coverage,bytes:Buffer.byteLength(bytes),localSHA256:sha(bytes)}))
}finally{await rm(dir,{recursive:true,force:true})}
