// Actual bundled City source support components. The only test
// instrumentation appends an export alias to a TEMPORARY copy of drive.js;
// groundLoad's original private function body is byte-for-byte unchanged.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const fixture=fileURLToPath(new URL('../../fixtures/HeliosOrbitalTiles.json',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2];assert(output&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'native-city-support-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
  const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths)
  execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
  const driveSource=join(work,'src','city','drive.js'),bytes=await readFile(driveSource)
  const blobSHA=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
  assert.equal(blobSHA,git('rev-parse',pin+':src/city/drive.js'))
  assert(bytes.toString().includes('p.altitude-=p.kerbLift\n    p.kerbLift=0'))
  const instrumented=Buffer.concat([bytes,Buffer.from('\nexport {groundLoad as __citySupportOracle};\n')])
  assert(instrumented.subarray(0,bytes.length).equals(bytes))
  await writeFile(driveSource,instrumented)
  const [a,b,drive,curb,trails,climbs,rails]=await Promise.all(
    ['city/atlas','city/blocks','city/drive','city/curbs','city/trails','city/climbs','city/mouth-rails'].map(load))
  const bundled=JSON.parse(await readFile(fixture)),ids=bundled.tiles.map(t=>t.id)
  assert.equal(bundled.sourceRevision,pin);assert.deepEqual(ids,[170,171,188,189])
  const config=new drive.City(668,31,'sport')
  const setup={vehicleID:config.player.variant,name:config.setup.name,wheelbase:config.setup.wheelbase,
    track:config.setup.track,frontWeight:config.setup.frontWeight,ruleset:config.surface.version,dt:1/120}
  assert.deepEqual([setup.vehicleID,setup.name,setup.wheelbase,setup.track,setup.frontWeight],[31,'ZXC mobile',2.705,1.75,.465])
  const inside=(x,z)=>ids.includes(b.chunkIndex(x,z))
  const gradientOK=(x,z)=>inside(x,z)&&inside(x+1,z)&&inside(x-1,z)&&inside(x,z+1)&&inside(x,z-1)
  for(const id of ids){
    const t=b.chunks[id]
    assert.equal(trails.trailAt(t.x,t.z),null)
    assert.equal(climbs.gateTile(t.x,t.z)?.id,id===189?'ridge14':undefined)
    assert(curb.paved(t.x,t.z))
  }
  function body(p,d=p.dynamics){
    return {x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,
      airborne:p.airborne,loose:p.loose,kerbLift:p.kerbLift,heaveRate:d.heaveRate,deflection:d.deflection,
      strut:p.strut,strutRate:p.strutRate,pitchRate:p.pitchRate,rollRate:p.rollRate,
      roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound}
  }
  function support(g){
    if(g.structure===null)return {kind:'terrain',id:null,y:g.y,gx:g.gx,gz:g.gz}
    if(Number.isInteger(g.structure.serial))return {kind:g.structure.mouthRail?'mouthRail':'solid',id:g.structure.serial,y:g.y,gx:g.gx,gz:g.gz}
    const tile=b.chunks[b.chunkIndex(g.structure.x,g.structure.z)]
    assert.equal(tile.heliosPool,g.structure)
    return {kind:'pool',id:g.structure.x<0?0:1,y:g.y,gx:g.gx,gz:g.gz}
  }
  function simplePose(x,z,altitude,speed,direction,azimuth,airborne=false){
    const p=config.player
    Object.assign(p,{x,z,altitude,mx:speed*Math.sin(direction),mz:-speed*Math.cos(direction),v:speed,vx:0,azimuth,
      airborne,loose:0,kerbLift:0})
    return body(p)
  }
  const loadRows=[],curbs=[],traces=[]
  let seed=0x9d8fa1ce
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
  function loadProbe(x,z,altitude,speed,direction,azimuth,airborne=false,label='regular',onlyLaunch=false){
    if(!gradientOK(x,z))return
    const pose=simplePose(x,z,altitude,speed,direction,azimuth,airborne)
    const p={...pose,ridge:0,adrenaline:false}
    const g=drive.floorAt(x,z,altitude)
    assert.equal(g.ramp,null)
    const v=Math.hypot(p.mx,p.mz)
    let span=null,forward=null,back=null
    if(!airborne&&v>=4&&!g.structure){
      // These actual source-coordinate samples are only for scope
      // admission and witness values, not a reconstruction of groundLoad.
      span=a.clamp(.104*v,4.5,9)
      const dx=p.mx*span/v,dz=p.mz*span/v
      if(!inside(x+dx,z+dz)||!inside(x-dx,z-dz))return
      forward=a.elevation(x+dx,z+dz);back=a.elevation(x-dx,z-dz)
    }
    const result={normalAccel:123,launch:456}
    drive.__citySupportOracle(p,result,g)
    if(onlyLaunch&&!result.launch)return
    const sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth),verges=g.structure?0:a.street(x,z)
    const trail=verges>12&&trails.trailAt(x,z)
    assert(!trail,'outside native paved road contract')
    const expected={ground:support(g),travelSpeed:v,slope:g.gx*sn-g.gz*cs,crossSlope:g.gx*cs+g.gz*sn,
      verges,grip:verges<13?1:.86,normalAccel:result.normalAccel,launch:result.launch,sampleSpan:span,forwardHeight:forward,backHeight:back}
    loadRows.push({pose,expected,label})
    return !!result.launch
  }
  const speeds=[0,3.999999,4,4.000001,7,13.999999,14,14.000001,25,55,80,110,136]
  for(let n=0;n<2200;n++){
    const x=-118+236*rng(),z=2+236*rng()
    loadProbe(x,z,a.elevation(x,z)+(rng()-.5)*8,speeds[n%speeds.length],(rng()*2-1)*Math.PI,(rng()*2-1)*Math.PI,n%13===0)
  }
  for(const [x,z] of [[0,127],[-60,60],[60,180],[6,119.9],[6,120.1],[-52,76],[46,75],[60,225]]){
    const y=a.elevation(x,z)
    for(const speed of speeds)for(const d of [0,Math.PI/2]){
      loadProbe(x,z,y+.3,speed,d,d+Math.PI/4,false,'source-speed-threshold')
      if(speed===14)loadProbe(x+2160,z-2160,y+.3,speed,d,0,false,'periodic')
    }
  }
  let launches=0
  for(let x=-110;x<=110&&launches<36;x+=5)for(let z=10;z<=230&&launches<36;z+=5)for(const d of [0,Math.PI/4,Math.PI/2]){
    if(launches<36&&loadProbe(x,z,a.elevation(x,z),136,d,0,false,'actual-crest',true))launches++
  }
  // Exact curb band, bevel joins, dropped crosswalk ends and directional
  // gate mouth cut; real source functions on all four actual chunks.
  for(const id of ids){
    const t=b.chunks[id]
    for(const d of [44.04-1e-8,44.04,44.04+1e-8,45.04,48.55-1e-8,48.55,48.55+1e-8,
      49.38-1e-8,49.38,49.38+1e-8,49.57-1e-8,49.57,49.57+1e-8,52])
      for(const s of [0,11.75-1e-8,11.75,11.75+1e-8,32,46.99,47,47.01]){
        for(const [dx,dz] of [[s,d],[s,-d],[d,s],[-d,s]]){
          const x=t.x+dx,z=t.z+dz
          assert(inside(x,z))
          curbs.push({x,z,height:curb.curbHeight(x,z)})
        }
      }
  }
  assert.equal(curb.curbHeight(60,229),0);assert(curb.curbHeight(60,131)>0)
  function memory(w){
    return {words:[...new Uint32Array(w.patches.buffer,w.patches.byteOffset,4)],ready:w.ready,quiet:w.quiet}
  }
  function captureTrace(name,poses){
    const game=new drive.City(668,31,'sport'),p=game.player,w=game.wheels
    const rows=[]
    for(let i=0;i<poses.length;i++){
      const target=poses[i]
      // Exact City step prologue at this test seam (no actual motion step).
      const beforeStrip=body(p)
      p.altitude-=p.kerbLift;p.kerbLift=0
      const afterStrip=body(p)
      if(target.clear)w.clear()
      const before=memory(w)
      const speed=target.speed??28,azimuth=target.yaw??0
      Object.assign(p,{x:target.x,z:target.z,azimuth,airborne:!!target.airborne,loose:0,
        mx:speed*Math.sin(azimuth),mz:-speed*Math.cos(azimuth),v:speed,vx:0})
      const hint=target.altitude??a.elevation(p.x,p.z)
      const floor=drive.floorAt(p.x,p.z,hint)
      p.altitude=p.airborne?(target.altitude??floor.y+2):floor.y
      const ground=drive.floorAt(p.x,p.z,p.altitude)
      assert(p.airborne||ground.y===p.altitude);assert.equal(ground.ramp,null)
      assert(gradientOK(p.x,p.z))
      const trail=a.street(p.x,p.z)>12&&trails.trailAt(p.x,p.z);assert(!trail)
      game.time+=setup.dt
      const input=body(p),samples=[]
      let disposition
      if(p.airborne||ground.structure||ground.ramp)disposition='clear'
      else if([...w.patches].every(n=>Object.is(n,0))&&!curb.tyresNearCurb(p.x,p.z,setup.wheelbase,setup.track,setup.frontWeight))disposition='farClear'
      else{
        disposition='sampled'
        const f=Math.sin(azimuth),c=Math.cos(azimuth)
        for(let i=0;i<4;i++){
          const side=i&1?1:-1,end=i<2?1:-1,x=side*setup.track*.5,z=setup.wheelbase*((end>0?1:0)-setup.frontWeight)
          const wx=p.x+c*x+f*z,wz=p.z+f*x-c*z
          assert(inside(wx,wz),'trace wheel outside qualified data')
          samples.push({index:i,x:wx,z:wz,curbHeight:curb.curbHeight(wx,wz)})
        }
      }
      // ACTUAL source class mutates its actual player support fields.
      w.update(game,ground,setup.dt)
      rows.push({beforeStrip,afterStrip,clear:!!target.clear,before,input,time:game.time,
        floor:support(ground),disposition,samples,after:body(p),memory:memory(w)})
    }
    traces.push({name,rows})
  }
  const positions=(xs,z,yaw=0)=>xs.map(x=>({x,z,yaw}))
  captureTrace('far-road',Array.from({length:12},(_,i)=>({x:0,z:127+i,yaw:0})))
  captureTrace('curb-cross-fall',positions([7,8,9,10,10.5,11,11.5,12,13,14,15,16,17,18,16,14,12,10,8,6],45))
  captureTrace('quiet-repeat-edges',Array.from({length:40},(_,i)=>({x:i%2?14:7,z:55,yaw:i%3===0?.1:0})))
  captureTrace('north-south-seam', [105,108,109,110,111,113,116,119.5,120.5,123,127,129,130,131,134,137,135,131,128,124,120,119,116,111,108,105].map(z=>({x:60,z,yaw:0})))
  captureTrace('mouth-gate-cut', [221,223,224,225,227,229,230,232,230,228,225,224,221].map(z=>({x:60,z,yaw:0})))
  const rail=b.obstacles[1330],top=rails.mouthRailTopAt(rail,rail.x,rail.z)
  const solid=b.obstacles[428]
  captureTrace('structure-clear-reentry',[
    {x:12,z:45},{x:13,z:45},{x:46,z:75,altitude:.5},
    {x:12,z:45},{x:13,z:45},{x:rail.x,z:rail.z,altitude:top+.12},
    {x:12,z:45},{x:13,z:45},{x:solid.x,z:solid.z,altitude:solid.top+.1},
    {x:12,z:45},{x:7,z:45},{x:0,z:127}
  ])
  captureTrace('airborne-clear-retrace',[
    {x:12,z:45},{x:13,z:45},{x:14,z:45,airborne:true,altitude:5},
    {x:15,z:45,airborne:true,altitude:5},{x:12,z:45},{x:13,z:45},
    {x:12,z:45,clear:true},{x:13,z:45},{x:0,z:127}
  ])
  const frames=traces.flatMap(t=>t.rows),count=kind=>frames.filter(r=>r.disposition===kind).length
  const coverage={
    loadLaunch:loadRows.filter(r=>r.expected.launch>0).length,
    loadStructure:loadRows.filter(r=>r.expected.ground.kind!=='terrain').length,
    sampled:count('sampled'),farClear:count('farClear'),clear:count('clear'),
    pulses:frames.filter(r=>r.after.roadPulse>r.input.roadPulse).length,
    falling:frames.filter(r=>r.before.ready&&r.before.words.some(w=>w!==0)&&r.memory.words.every(w=>w===0)&&r.after.heaveRate!==r.input.heaveRate).length,
    retainedOnClear:frames.filter(r=>r.disposition==='clear'&&r.before.words.some(w=>w!==0)&&r.before.words.every((w,i)=>w===r.memory.words[i])).length,
    suppressed:frames.filter(r=>r.disposition==='sampled'&&r.before.quiet>r.time&&r.after.heaveRate!==r.input.heaveRate&&r.after.roadPulse===r.input.roadPulse).length
  }
  assert(coverage.loadLaunch>=36&&coverage.loadStructure>0&&coverage.sampled>20&&coverage.clear>=5&&coverage.farClear>0&&
    coverage.pulses>=2&&coverage.falling>0&&coverage.retainedOnClear>=3&&coverage.suppressed>0)
  await writeFile(output,JSON.stringify({pin,tree,blobSHA,setup,loadRows,curbs,traces,coverage}))
  console.log('CITY_VEHICLE_SUPPORT_SOURCE_ORACLE',JSON.stringify({loads:loadRows.length,curbs:curbs.length,traces:traces.length,frames:frames.length,...coverage}))
}finally{await rm(work,{recursive:true,force:true})}
