// Canonical City world data from the actual bundled web revision, not a
// reconstructed city mesh. Only JS/JSON source files are archived; no art,
// audio, browser, GPU, network or physics steps are needed for this slice.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const fixture=fileURLToPath(new URL('./terrain-asterion-36.json',import.meta.url)),bendFile=fileURLToPath(new URL('./bends-f32.bin',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree,'exact bundled City source required')
const mode=process.argv[2]
assert(['--write','--check'].includes(mode)&&process.argv.length===3)
const prior=[132,133,134,135,136,151,154,169,170,171,187,188,189,190],expanded=[126,127,128,129,130,131,144,145,146,147,149,150,162,163,164,165,168,180,182,183,185,186],ids=[...prior,...expanded].sort((a,b)=>a-b),dir=await mkdtemp(join(tmpdir(),'native-city-pin-'))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const srcPaths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(dir,'src','city',name+'.js')).href)
try{
  const archive=join(dir,'src.tar')
  git('archive','-o',archive,pin,...srcPaths)
  execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const [a,b,p,w,pools,foot,trails,climbs,curbs]=await Promise.all(['atlas','blocks','street-plan','walls','helios-pools','street-footprints','trails','climbs','curbs'].map(load))
  assert.equal(a.cityVersion,4);assert.equal(a.size,2160);assert.equal(a.block,120);assert.equal(a.cell,3)
  assert.equal(b.chunks.length,324);assert.equal(b.obstacles.length,1369);assert.equal(p.sites.length,11310)
  const spawn=a.eventById.orbital
  assert.deepEqual([spawn.x,spawn.z,spawn.angle,spawn.zone],[0,127,0,4])
  assert((await readFile(join(dir,'src','city','drive.js'),'utf8')).includes("this.travel('orbital',match?.seat??0)"))
  // Every region3 tile with ordinary static colliders. Exclude real
  // shelter breakage (148), special Dawn Dial floor (166), paired street sibling (167), and two actual portal/mouth owners (181,184).
  const region3=b.chunks.map((t,id)=>({t,id})).filter(({t})=>a.region(t.x,t.z)===3)
  assert.deepEqual(region3.filter(({id})=>!ids.includes(id)).map(({id})=>id),[148,166,167,181,184])
  assert.deepEqual(region3.filter(({id})=>ids.includes(id)).map(({id})=>id),[...expanded,132].sort((a,b)=>a-b))
  const bends=Buffer.alloc(a.bends.length*4);assert.equal(a.bends.length,720)
  for(let i=0;i<a.bends.length;i++)bends.writeFloatLE(a.bends[i],4*i)
  const staticMap=new Map(),streetMap=new Map()
  function staticID(o){assert.equal(b.obstacles[o.serial],o);staticMap.set(o.serial,o);return o.serial}
  function streetID(o){assert.equal(p.sites[o.id],o);streetMap.set(o.id,o);return o.id}
  const tiles=ids.map(id=>{
    const t=b.chunks[id],x=t.x-a.block/2,z=t.z-a.block/2,col=id%18,row=Math.floor(id/18)
    assert.equal(b.chunkIndex(t.x,t.z),id)
    const region=expanded.includes(id)||id===132?3:4;assert.equal(a.region(t.x,t.z),region)
    if(region===3){
      assert(!t.heliosPool)
      assert(curbs.paved(t.x,t.z)&&!trails.trailAt(t.x,t.z)&&!climbs.gateTile(t.x,t.z))
      // Actual loose trail rectangles do not intersect these region3
      // bounds (at z=-360 or lower, or entirely outside this x domain).
      for(const path of trails.trails)assert(t.x+60<=path.x-32||t.x-60>path.x+32||t.z-60>path.z||t.z+60<=path.z-path.length)
      assert(t.nearby.every(o=>o.area===3&&['marble','column','sceneProp'].includes(o.kind)&&Object.keys(o).sort().join(',')==='area,d,h,kind,serial,top,w,x,y,z'))
    }
    assert((t.floorRamps?.length??0)===0,'new deck scope needs explicit floor contract')
    const heights=Buffer.alloc(41*41*4)
    for(let j=0;j<=40;j++)for(let i=0;i<=40;i++){
      const n=a.heights[((row*40+j)%a.tiles)*a.tiles+(col*40+i)%a.tiles]
      assert.equal(a.elevation(x+i*3,z+j*3),n)
      heights.writeFloatLE(n,(j*41+i)*4)
    }
    const staticOwned=t.solids.map(staticID),staticNearby=t.nearby.map(staticID)
    const wallRows=Array.from({length:16},(_,j)=>{
      let mask=0
      for(let i=0;i<16;i++){
        const candidates=w.bodyWallCandidates(x+(i+.5)*7.5,z+(j+.5)*7.5)
        if(candidates.length){assert.equal(candidates,t.nearby);mask|=1<<i}
      }
      return mask
    })
    const streetOwned=p.districts[id].map(streetID)
    const contactBins=Array.from({length:36},(_,k)=>p.contactsAt(x+(k%6+.5)*20,z+(Math.floor(k/6)+.5)*20).map(streetID))
    const pool=t.heliosPool?{index:pools.heliosPools.indexOf(t.heliosPool),x:t.heliosPool.x,y:t.heliosPool.y,z:t.heliosPool.z,r:t.heliosPool.r}:null
    return {id,x,z,region,seed:t.seed,heights:heights.toString('base64'),staticOwned,staticNearby,wallRows,streetOwned,contactBins,pool,
      floorRamps:(t.floorRamps??[]).map(r=>a.ramps.indexOf(r))}
  })
  // Preserve actual physical shape qualification and optional source tags.
  // Never substitute a mouth-rail AABB for its actual narrow-phase shape.
  const staticRecords=[...staticMap.values()].sort((a,b)=>a.serial-b.serial).map(o=>{
    const {serial,kind,x,y,z,w,d,h,top,area,mouthRail,extensionMouth,heliosPost,marketCounter,meetGate}=o
    assert.deepEqual(Object.keys(o).sort(),Object.keys({serial,kind,x,y,z,w,d,h,top,area,...extensionMouth===undefined?{}:{extensionMouth},...heliosPost===undefined?{}:{heliosPost},...marketCounter===undefined?{}:{marketCounter},...meetGate===undefined?{}:{meetGate},...mouthRail===undefined?{}:{mouthRail}}).sort())
    const rail=mouthRail&&{gate:{index:mouthRail.g.index,id:mouthRail.g.id,pose:mouthRail.g.pose,layout:mouthRail.g.layout,
      x:mouthRail.g.x,z:mouthRail.g.z,dir:mouthRail.g.dir,roadWidth:mouthRail.g.roadWidth},
      side:mouthRail.side,from:mouthRail.from,to:mouthRail.to,c:mouthRail.c,s:mouthRail.s,hw:mouthRail.hw,hd:mouthRail.hd}
    return {serial,kind,x,y,z,w,d,h,top,area,extensionMouth,heliosPost,marketCounter,meetGate,rail}
  })
  // Sites' w,d are half extents, unlike static obstacles. These IDs are
  // separate physical contact identities, including external bin members.
  const streetRecords=[...streetMap.values()].sort((a,b)=>a.id-b.id).map(o=>{
    const {id,kind,x,y,z,w,d,h,mass,sn,cs,yaw,radius,gx,gz,sound,zone,seed,delay,across}=o
    const r={id,kind,x,y,z,w,d,h,mass,sn,cs,yaw,radius,gx,gz,sound,zone,seed,delay,across}
    assert.deepEqual(Object.keys(o).sort(),Object.keys(r).filter(k=>r[k]!==undefined).sort())
    return {...r,queryRange:foot.streetQueryRange(kind)}
  })
  assert.equal(ids.length,36)
  assert.deepEqual(staticRecords.filter(r=>r.rail).map(r=>[r.serial,r.rail.gate.id]),
    [[1330,'ridge14'],[1331,'ridge14'],[1336,'ridge14'],[1337,'ridge14']])
  const data={schema:5,sourceRevision:pin,sourceTree:tree,cityVersion:a.cityVersion,world:a.size,block:a.block,cell:a.cell,
    xAxis:'east',zAxis:'south',yAxis:'up',units:'metres',heading:'clockwiseFromNorth',spawn:{id:spawn.id,x:spawn.x,z:spawn.z,heading:spawn.angle},
    totalChunks:b.chunks.length,totalStatic:b.obstacles.length,totalStreet:p.sites.length,tiles,staticRecords,streetRecords}
  assert.deepEqual(tiles.filter(t=>t.pool!==null).map(t=>[t.id,t.pool.index]),[[170,0],[171,1]])
  const text=JSON.stringify(data)+'\n'
  const previousBytes=await readFile(new URL('../helios-tile132-qualification-x42/terrain-helios-14.json',import.meta.url))
  assert.equal(hash(previousBytes),'a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528')
  const previous=JSON.parse(previousBytes)
  const projection={...data,schema:4,tiles:tiles.filter(t=>prior.includes(t.id)),staticRecords:staticRecords.filter(o=>previous.staticRecords.some(p=>p.serial===o.serial)),
    streetRecords:streetRecords.filter(o=>previous.streetRecords.some(p=>p.id===o.id))}
  assert.equal(JSON.stringify(projection)+'\n',previousBytes.toString(),'locked 36-to-14 projection')
  if(mode==='--write'){await writeFile(fixture,text);await writeFile(bendFile,bends)}
  else{assert((await readFile(fixture)).equals(Buffer.from(text)),'archive bytes differ from original City source');assert((await readFile(bendFile)).equals(bends),'source bend bytes differ')}
  console.log('CITY_ASTERION_36_ARCHIVE',JSON.stringify({ids,bytes:Buffer.byteLength(text),sha256:hash(text),staticRecords:staticRecords.length,streetRecords:streetRecords.length,rawHeightBytes:tiles.length*41*41*4,bendsSHA:hash(bends)}))
}finally{await rm(dir,{recursive:true,force:true})}
