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
const fixture=fileURLToPath(new URL('../fixtures/HeliosOrbitalTiles.json',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree,'exact bundled City source required')
const mode=process.argv[2],output=process.argv[3]
assert(['--write','--check'].includes(mode)&&output&&process.argv.length===4)
const ids=[170,171,188,189],dir=await mkdtemp(join(tmpdir(),'native-city-pin-'))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const srcPaths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(dir,'src','city',name+'.js')).href)
try{
  const archive=join(dir,'src.tar')
  git('archive','-o',archive,pin,...srcPaths)
  execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const [a,b,p,w,pools,foot]=await Promise.all(['atlas','blocks','street-plan','walls','helios-pools','street-footprints'].map(load))
  assert.equal(a.cityVersion,4);assert.equal(a.size,2160);assert.equal(a.block,120);assert.equal(a.cell,3)
  assert.equal(b.chunks.length,324);assert.equal(b.obstacles.length,1369);assert.equal(p.sites.length,11310)
  const spawn=a.eventById.orbital
  assert.deepEqual([spawn.x,spawn.z,spawn.angle,spawn.zone],[0,127,0,4])
  assert((await readFile(join(dir,'src','city','drive.js'),'utf8')).includes("this.travel('orbital',match?.seat??0)"))
  const staticMap=new Map(),streetMap=new Map()
  function staticID(o){assert.equal(b.obstacles[o.serial],o);staticMap.set(o.serial,o);return o.serial}
  function streetID(o){assert.equal(p.sites[o.id],o);streetMap.set(o.id,o);return o.id}
  const tiles=ids.map(id=>{
    const t=b.chunks[id],x=t.x-a.block/2,z=t.z-a.block/2,col=id%18,row=Math.floor(id/18)
    assert.equal(b.chunkIndex(t.x,t.z),id);assert.equal(a.region(t.x,t.z),4);assert.equal(a.districtName(t.x,t.z),'Helios Plaza')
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
    return {id,x,z,region:4,seed:t.seed,heights:heights.toString('base64'),staticOwned,staticNearby,wallRows,streetOwned,contactBins,pool,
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
  assert.equal(staticRecords.length,38);assert.equal(streetRecords.length,159)
  const data={schema:1,sourceRevision:pin,sourceTree:tree,cityVersion:a.cityVersion,world:a.size,block:a.block,cell:a.cell,
    xAxis:'east',zAxis:'south',yAxis:'up',units:'metres',heading:'clockwiseFromNorth',spawn:{id:spawn.id,x:spawn.x,z:spawn.z,heading:spawn.angle},
    totalChunks:b.chunks.length,totalStatic:b.obstacles.length,totalStreet:p.sites.length,tiles,staticRecords,streetRecords}
  const text=JSON.stringify(data)+'\n'
  if(mode==='--write')await writeFile(fixture,text)
  else assert.equal(hash(await readFile(fixture)),hash(text),'committed real City source payload differs')
  const inside=(x,z)=>ids.includes(b.chunkIndex(x,z))
  const probes=[]
  function probe(x,z){
    if(!inside(x,z))return
    // Actual source function writes an output object rather than returning it.
    const g={};if([inside(x+1,z),inside(x-1,z),inside(x,z+1),inside(x,z-1)].every(Boolean))a.elevationGradient(x,z,g)
    probes.push({x,z,id:b.chunkIndex(x,z),height:a.elevation(x,z),street:a.street(x,z),gradient:Object.hasOwn(g,'gx')?g:null,
      nearby:b.solidsAt(x,z).map(o=>o.serial),walls:w.bodyWallCandidates(x,z).map(o=>o.serial),contacts:p.contactsAt(x,z).map(o=>o.id)})
  }
  for(const t of tiles){
    // Full 16×16 wall and 6×6 breakable bin domains plus real grid/diagonal.
    for(let j=0;j<16;j++)for(let i=0;i<16;i++)probe(t.x+(i+.5)*7.5,t.z+(j+.5)*7.5)
    for(let j=0;j<6;j++)for(let i=0;i<6;i++)probe(t.x+(i+.5)*20,t.z+(j+.5)*20)
    for(let j=0;j<40;j+=3)for(let i=0;i<40;i+=3){probe(t.x+i*3,t.z+j*3);probe(t.x+i*3+1.5,t.z+j*3+1.5)}
  }
  // Authentic adjacent seams, exact seam ownership, and nearest-image wraps.
  for(let n=0;n<240;n+=3){
    for(const d of [-1e-7,0,1e-7]){probe(d,n+.31);probe(n-120+.37,120+d)}
  }
  let seed=0x5ca7a321
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
  for(let n=0;n<2048;n++){
    const x=-120+240*rng(),z=240*rng()
    probe(x,z);if(n%31===0)probe(x+2160*(n%2?1:-2),z+2160)
  }
  probe(spawn.x,spawn.z)
  const lattice=tiles.map(t=>{
    const raw=Buffer.from(t.heights,'base64')
    return {id:t.id,words:Array.from({length:1681},(_,i)=>raw.readUInt32LE(i*4))}
  })
  const roadCentrelines=tiles.flatMap(t=>{
    const col=t.id%18,row=Math.floor(t.id/18),x=t.x,z=t.z
    return [
      ["ns:"+col+":"+row,x,z,x,z+120],["ns:"+((col+1)%18)+":"+row,x+120,z,x+120,z+120],
      ["ew:"+row+":"+col,x,z,x+120,z],["ew:"+((row+1)%18)+":"+col,x,z+120,x+120,z+120]
    ].map(([key,x0,z0,x1,z1])=>{
      const h=Buffer.alloc(4)
      const words=Array.from({length:41},(_,i)=>{
        const x=x0+(x1-x0)*i/40,z=z0+(z1-z0)*i/40
        assert.equal(a.street(x,z),0,'authentic source grid centreline')
        h.writeFloatLE(a.elevation(x,z));return h.readUInt32LE(0)
      })
      return {tile:t.id,key,x0,z0,x1,z1,words}
    })
  })
  const observed={pin,tree,probes,lattice,roadCentrelines,fixtureSHA256:hash(text),bytes:Buffer.byteLength(text)}
  await writeFile(output,JSON.stringify(observed))
  console.log('CITY_PINNED_SOURCE_ORACLE',JSON.stringify({tiles:ids,bytes:observed.bytes,sha256:observed.fixtureSHA256,
    staticRecords:staticRecords.length,streetRecords:streetRecords.length,probes:probes.length,
    gradients:probes.filter(p=>p.gradient).length,emptyWall:probes.filter(p=>!p.walls.length).length,
    blockedWall:probes.filter(p=>p.walls.length).length}))
}finally{await rm(dir,{recursive:true,force:true})}
