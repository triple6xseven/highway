// Execute actual original City floor and physical collision source at the
// bundled web pin. No reconstructed JS solver, art or actual vehicle drive.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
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
const srcPaths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const work=await mkdtemp(join(tmpdir(),'native-city-contact-pin-'))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
  const archive=join(work,'src.tar')
  git('archive','-o',archive,pin,...srcPaths)
  execFileSync('tar',['-xf',archive,'-C',work])
  await writeFile(join(work,'package.json'),'{"type":"module"}')
  const [a,b,drive,w,rails,ridge,pools,climbs,track]=await Promise.all(
    ['city/atlas','city/blocks','city/drive','city/walls','city/mouth-rails','city/ridge-road','city/helios-pools','city/climbs','touge-track'].map(load))
  const bundled=JSON.parse(await readFile(fixture))
  assert.equal(bundled.sourceRevision,pin);assert.equal(bundled.sourceTree,tree)
  const ids=bundled.tiles.map(t=>t.id)
  assert.deepEqual(ids,[170,171,188,189])
  const solids=bundled.staticRecords.map(r=>b.obstacles[r.serial]);assert.equal(solids.length,38)
  const railSolids=solids.filter(o=>o.mouthRail);assert.equal(railSolids.length,4)
  const gate=climbs.climbs.find(g=>g.id==='ridge14')
  const bits=n=>{const b=Buffer.alloc(8);b.writeDoubleBE(n);return b.toString('hex')}
  const constants={
    mouthSlope:bits(-track.mountainSampler(gate.index).grade(track.tougeLength)*climbs.approach),
    mouthBase:bits(a.elevation(gate.x,gate.z)),tan15:bits(Math.tan(Math.PI/12)),
    diag:bits(Math.SQRT1_2/Math.cos(Math.PI/12)),railThickness:bits(rails.mouthRailThickness)
  }
  assert.deepEqual(constants,{mouthSlope:'4013496e9b5a2bc8',mouthBase:'3f740423a0000000',
    tan15:'3fd126145e9ecd56',diag:'3fe76cf5d0b09955',railThickness:'3ff4f5c28f5c28f6'})
  const inside=(x,z)=>ids.includes(b.chunkIndex(x,z))
  const gradientsAvailable=(x,z)=>inside(x,z)&&inside(x+1,z)&&inside(x-1,z)&&inside(x,z+1)&&inside(x,z-1)
  const floor=[],volume=[],wall=[]
  const floorKinds={},wallKinds={}
  let railAABBFalse=0,railDepthWitness=0,poolClipped=0,roundedReject=0,roundedAccept=0
  function ground(x,z,altitude,label='regular'){
    if(!gradientsAvailable(x,z))return
    const p=drive.floorAt(x,z,altitude)
    assert.equal(p.ramp,null);assert([p.y,p.gx,p.gz].every(Number.isFinite))
    let kind='terrain',id=null
    if(p.structure!==null){
      if(Number.isInteger(p.structure.serial)){kind=p.structure.mouthRail?'mouthRail':'solid';id=p.structure.serial}
      else{kind='pool';id=pools.heliosPools.indexOf(p.structure);assert([0,1].includes(id))}
    }
    floorKinds[kind]=(floorKinds[kind]??0)+1
    floor.push({x,z,altitude,kind,id,y:p.y,gx:p.gx,gz:p.gz,label})
    if(kind==='mouthRail'&&Math.abs(p.y-b.obstacles[id].top)>0.01)railDepthWitness++
    return {kind,id}
  }
  function occupied(x,y,z,margin=0,label='regular'){
    if(!inside(x,z))return
    const hit=b.insideSolid(x,y,z,margin)
    volume.push({x,y,z,margin,hit,label})
    return hit
  }
  // Zero velocity, fixed altitude, no underside-flight motion. Observe
  // actual source writes to the pose to detect even microscopic geometric
  // correction. This is the original walls() function with ONE genuine
  // source candidate, not an external recreation of the SAT equations.
  function body(s,x,z,altitude,azimuth,label='regular'){
    if(!inside(x,z))return
    let px=x,pz=z,writes=0
    const p={prototype:0,altitude,azimuth,mx:0,mz:0,airV:0,dynamics:{yawRate:0}}
    Object.defineProperties(p,{
      x:{get:()=>px,set:v=>{px=v;writes++}},z:{get:()=>pz,set:v=>{pz=v;writes++}}
    })
    const candidates=w.bodyWallCandidates(x,z)
    const candidate=candidates.includes(s)
    w.walls({player:p},altitude,candidate?[s]:[])
    assert(writes===0||writes===2);assert.equal(p.altitude,altitude);assert.equal(p.mx,0);assert.equal(p.mz,0);assert.equal(p.dynamics.yawRate,0)
    assert(Number.isFinite(px)&&Number.isFinite(pz))
    const hit=writes!==0
    const top=s.mouthRail?rails.mouthRailTopAt(s,x,z):s.top
    const bottom=s.mouthRail?top-rails.mouthRailThickness:s.y
    wall.push({serial:s.serial,x,z,altitude,azimuth,candidate,hit,projectedX:px,projectedZ:pz,bottom,top,label})
    if(hit)wallKinds[s.mouthRail?'mouthRail':s.kind]=(wallKinds[s.mouthRail?'mouthRail':s.kind]??0)+1
    return hit
  }
  let seed=0x638d892c
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
  // Actual four-tile seams and random terrain at varied support altitudes.
  for(let n=0;n<2000;n++){
    const x=-118+236*rng(),z=2+236*rng(),h=a.elevation(x,z)
    ground(x,z,h+(rng()-.5)*8)
    if(n%31===0)ground(x+2160,z-2160,h+.5,'periodic')
    occupied(x,h+.7,z,n%3===0?2.5:0.94)
  }
  for(let n=2;n<238;n+=3)for(const d of [-1e-7,0,1e-7]){
    ground(d,n+.23,a.elevation(d,n+.23),'x-seam')
    ground(n-120+.19,120+d,a.elevation(n-120+.19,120+d),'z-seam')
  }
  ground(0,127,a.elevation(0,127),'orbital-spawn')
  // Contact boundaries around each actual authored solid, not random boxes.
  for(const s of solids){
    const hw=s.w*.5,hd=s.d*.5
    for(const [x,z] of [[s.x,s.z],[s.x+hw,s.z],[s.x-hw,s.z],[s.x,s.z+hd],[s.x,s.z-hd],
                        [s.x+hw+1e-7,s.z],[s.x+hw-1e-7,s.z+hd-1e-7],[s.x+hw,s.z+hd]]){
      for(const altitude of [s.top-.27-1e-8,s.top-.27,s.top-.27+1e-8,s.top+.5,s.y])ground(x,z,altitude,'solid-edge')
      for(const y of [s.y-1e-8,s.y,s.y+1e-8,(s.y+s.top)/2,s.top-1e-8,s.top,s.top+1e-8])
        for(const margin of [0,.94,2.5])occupied(x,y,z,margin,'solid-volume-edge')
    }
    const trim=s.kind==='tower'?.21:0,L=2.38-.135,W=1.14-.135
    const wx=hw+trim,wz=hd+trim
    const points=[[s.x,s.z],
      [s.x+wx+W+.12,s.z],[s.x+wx+W+.15,s.z],
      [s.x,s.z+wz+L+.12],[s.x,s.z+wz+L+.15],
      [s.x-wx-W-.12,s.z],[s.x,s.z-wz-L-.12],
      [s.x+wx+W+.09,s.z+wz+L+.09],[s.x+wx+W+.10,s.z+wz+L+.10],
      [s.x-wx-W-.09,s.z-wz-L-.09]]
    for(const [x,z] of points)for(const yaw of [0,Math.PI/4,-Math.PI/3,Math.PI/2])
      for(const altitude of [s.y-1.35,s.y-1.35+1e-7,s.y+.1,s.top-.035-1e-7,s.top-.035,s.top])
        body(s,x,z,altitude,yaw,'stock-solid-boundary')
    if(!s.mouthRail&&s.kind==='tower'){
      const hit=body(s,s.x+wx+W+.09,s.z+wz+L+.09,s.y+.1,0,'rounded-true')
      const miss=body(s,s.x+wx+W+.10,s.z+wz+L+.10,s.y+.1,0,'rounded-false')
      if(hit===true)roundedAccept++
      if(miss===false)roundedReject++
    }
  }
  // Actual tilted mouth-wall footprint, graded top and insideSolid's
  // strict bottom/top; AABB-only false positives are discriminating cases.
  for(const s of railSolids){
    const r=s.mouthRail
    for(const u of [-r.hw-.03,-r.hw,-r.hw+1e-8,0,r.hw-1e-8,r.hw,r.hw+.03])for(const v of [-r.hd-.1,-r.hd,-r.hd*.5,0,r.hd*.5,r.hd,r.hd+.1]){
      const x=s.x+u*r.c+v*r.s,z=s.z-u*r.s+v*r.c
      const top=rails.mouthRailTopAt(s,x,z)
      for(const altitude of [top-.27-1e-8,top-.27,top-.27+1e-8,top+.4])ground(x,z,altitude,'mouth-floor')
      for(const y of [top-rails.mouthRailThickness-1e-8,top-rails.mouthRailThickness,top-rails.mouthRailThickness+1e-8,top-.1,top-1e-8,top,top+1e-8]){
        for(const m of [0,.15,.94])occupied(x,y,z,m,'mouth-volume')
        if(inside(x,z)&&Math.abs(a.wrap(x-s.x))<s.w*.5&&Math.abs(a.wrap(z-s.z))<s.d*.5&&y>s.y&&y<s.top&&
           !rails.mouthRailContains(s,x,z)&&!b.insideSolid(x,y,z,0))railAABBFalse++
      }
      for(const yaw of [0,.4,-.9])for(const altitude of [top-.035-1e-7,top-.035,top-1.0,top-rails.mouthRailThickness-1.35])
        body(s,x,z,altitude,yaw,'mouth-stock-wall')
    }
  }
  // The actual 12-sided pool is not a circle/square; rim, slope and
  // altitude clamp including threshold and actual source structure ID.
  for(const pool of pools.heliosPools.slice(0,2)){
    for(let n=0;n<40;n++){
      const theta=n*2*Math.PI/40
      for(const radius of [0,.35-1e-8,.35,.35+1e-8,pool.r*.6,pool.r-.69-1e-8,pool.r-.69,pool.r-.69+1e-8,pool.r*.98,pool.r,pool.r+.01]){
        const x=pool.x+radius*Math.cos(theta),z=pool.z+radius*Math.sin(theta)
        const h=a.elevation(x,z),fully=drive.floorAt(x,z,500)
        for(const altitude of [h,fully.y-.44-1e-8,fully.y-.44,fully.y-.44+1e-8,fully.y+.3])ground(x,z,altitude,'pool-floor')
        // Inside nominal circle but outside a dodecagonal face. Compare
        // actual poolFloor and full floorAt, not a circle proxy.
        const out={y:h,structure:null,gx:0,gz:0}
        pools.poolFloor(pool,x,z,500,out)
        if(radius<pool.r&&radius>pool.r*.95&&out.structure===null&&fully.structure!==pool)poolClipped++
      }
    }
  }
  assert(floorKinds.terrain>1000&&floorKinds.solid>100&&floorKinds.pool>100&&floorKinds.mouthRail>100)
  assert(wallKinds.tower>0&&wallKinds.sceneProp>0&&wallKinds.portal>0&&wallKinds.mouthRail>0)
  assert(railAABBFalse>0&&railDepthWitness>0&&poolClipped>0&&roundedAccept>0&&roundedReject>0)
  const coverage={floorKinds,wallKinds,railAABBFalse,railDepthWitness,poolClipped,roundedReject,roundedAccept}
  await writeFile(output,JSON.stringify({pin,tree,constants,floor,volume,wall,coverage}))
  console.log('CITY_CONTACT_SOURCE_ORACLE',JSON.stringify({floor:floor.length,volume:volume.length,wall:wall.length,...coverage}))
}finally{await rm(work,{recursive:true,force:true})}
