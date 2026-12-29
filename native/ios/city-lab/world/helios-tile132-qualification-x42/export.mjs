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
const fixture=fileURLToPath(new URL('./terrain-helios-14.json',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree,'exact bundled City source required')
const mode=process.argv[2]
assert(['--write','--check'].includes(mode)&&process.argv.length===3)
const ids=[132,133,134,135,136,151,154,169,170,171,187,188,189,190],dir=await mkdtemp(join(tmpdir(),'native-city-pin-'))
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
  // Choose only based on the original region/feature census. District
  // display labels alone also cover tiles outside physical region 4.
  const region4=b.chunks.map((t,id)=>({t,id})).filter(({t})=>a.region(t.x,t.z)===4)
  assert.deepEqual(region4.filter(({t,id})=>!(t.floorRamps?.length) &&
    (!t.heliosPool || [170,171].includes(id))).map(({id})=>id),ids.slice(1))
  assert.deepEqual(region4.filter(({id})=>!ids.includes(id)).map(({id,t})=>
    [id,pools.heliosPools.includes(t.heliosPool),t.floorRamps?.length??0]),
    [[152,true,0],[153,true,1],[172,true,0]])
  const staticMap=new Map(),streetMap=new Map()
  function staticID(o){assert.equal(b.obstacles[o.serial],o);staticMap.set(o.serial,o);return o.serial}
  function streetID(o){assert.equal(p.sites[o.id],o);streetMap.set(o.id,o);return o.id}
  const tiles=ids.map(id=>{
    const t=b.chunks[id],x=t.x-a.block/2,z=t.z-a.block/2,col=id%18,row=Math.floor(id/18)
    assert.equal(b.chunkIndex(t.x,t.z),id)
    const region=id===132?3:4;assert.equal(a.region(t.x,t.z),region)
    if(id!==132)assert.equal(a.districtName(t.x,t.z),'Helios Plaza')
    else {
      assert(!t.heliosPool)
      assert.deepEqual(t.nearby.map(o=>[o.serial,o.kind,o.area]),[322,323,324,325].map(n=>[n,'marble',3]))
      assert(Math.max(...a.bends)<120&&Math.min(...a.bends)>-120) // original hairpin branch simplifies on this exact tile.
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
  assert.deepEqual([staticRecords.length,streetRecords.length],[71,545])
  assert.deepEqual(staticRecords.filter(r=>r.rail).map(r=>[r.serial,r.rail.gate.id]),
    [[1330,'ridge14'],[1331,'ridge14'],[1336,'ridge14'],[1337,'ridge14']])
  const data={schema:4,sourceRevision:pin,sourceTree:tree,cityVersion:a.cityVersion,world:a.size,block:a.block,cell:a.cell,
    xAxis:'east',zAxis:'south',yAxis:'up',units:'metres',heading:'clockwiseFromNorth',spawn:{id:spawn.id,x:spawn.x,z:spawn.z,heading:spawn.angle},
    totalChunks:b.chunks.length,totalStatic:b.obstacles.length,totalStreet:p.sites.length,tiles,staticRecords,streetRecords}
  assert.deepEqual(tiles.filter(t=>t.pool!==null).map(t=>[t.id,t.pool.index]),[[170,0],[171,1]])
  const text=JSON.stringify(data)+'\n'
  const previousBytes=await readFile(new URL('../helios-expansion-data-x36/terrain-helios-13.json',import.meta.url))
  assert.equal(hash(previousBytes),'deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529')
  const previous=JSON.parse(previousBytes)
  const projection={...data,schema:3,tiles:tiles.slice(1),staticRecords:staticRecords.filter(o=>o.area===4),
    streetRecords:streetRecords.filter(o=>previous.streetRecords.some(p=>p.id===o.id))}
  assert.equal(JSON.stringify(projection)+'\n',previousBytes.toString(),'locked fourteen-to-thirteen projection')
  const censusBytes=await readFile(new URL('../helios-contact-product-x41/marble132.source.json',import.meta.url))
  assert.equal(hash(censusBytes),'871264e27fff884803e38d4653b4ec1550c7faff079f71e9ba510c2baca0f681')
  const census=JSON.parse(censusBytes),marble=tiles[0]
  assert.equal(marble.heights,census.heights)
  assert.deepEqual(marble.staticNearby,census.staticNearby.map(o=>o.serial))
  assert.deepEqual(marble.streetOwned,census.streetOwned)
  assert.deepEqual(marble.contactBins,census.streetBins)
  if(mode==='--write')await writeFile(fixture,text)
  else assert((await readFile(fixture)).equals(Buffer.from(text)),'archive bytes differ from original City source')
  console.log('CITY_HELIOS_14_ARCHIVE',JSON.stringify({ids,bytes:Buffer.byteLength(text),sha256:hash(text),staticRecords:staticRecords.length,streetRecords:streetRecords.length,rawHeightBytes:tiles.length*41*41*4}))
}finally{await rm(dir,{recursive:true,force:true})}
