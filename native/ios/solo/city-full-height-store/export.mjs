// Canonical full City physical data, from the pinned bundled source. The
// height file is directly seekable; metadata is evidence, not solver admission.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [owner,out,previous]=process.argv.slice(2).map(p=>resolve(p))
assert(owner&&out&&previous)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',owner,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const sha=b=>createHash('sha256').update(b).digest('hex')
const priorBytes=await readFile(previous)
assert.equal(sha(priorBytes),'52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4')
const prior=JSON.parse(priorBytes)
const temp=await mkdtemp(join(tmpdir(),'full-city-source-'))
try{
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  const tar=join(temp,'source.tar')
  git('archive','-o',tar,pin,...paths)
  execFileSync('tar',['-xf',tar,'-C',temp])
  await writeFile(join(temp,'package.json'),'{"type":"module"}')
  const load=n=>import(pathToFileURL(join(temp,'src','city',n+'.js')).href)
  const [a,b,p,w,pools,foot]=await Promise.all(['atlas','blocks','street-plan','walls','helios-pools','street-footprints'].map(load))
  assert.deepEqual([a.cityVersion,a.size,a.block,a.cell,a.tiles,b.chunks.length,b.obstacles.length,p.sites.length],[4,2160,120,3,720,324,1369,11310])
  const width=18,side=41,tileBytes=side*side*4,header=Buffer.alloc(16)
  header.write('HWYHGT01',0,'ascii');header.writeUInt32LE(324,8);header.writeUInt32LE(tileBytes,12)
  const heights=[],tiles=[]
  const staticIDs=list=>list.map(o=>{assert.equal(b.obstacles[o.serial],o);return o.serial})
  const streetIDs=list=>list.map(o=>{assert.equal(p.sites[o.id],o);return o.id})
  for(const [id,t] of b.chunks.entries()){
    const x=t.x-60,z=t.z-60,col=id%width,row=Math.floor(id/width)
    assert.equal(b.chunkIndex(t.x,t.z),id)
    const raw=Buffer.alloc(tileBytes)
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const n=a.heights[((row*40+j)%a.tiles)*a.tiles+(col*40+i)%a.tiles]
      assert(Number.isFinite(n));assert.equal(a.elevation(x+i*3,z+j*3),n)
      raw.writeFloatLE(n,(j*side+i)*4)
    }
    heights.push(raw)
    const wallRows=Array.from({length:16},(_,j)=>{
      let mask=0
      for(let i=0;i<16;i++){
        const candidates=w.bodyWallCandidates(x+(i+.5)*7.5,z+(j+.5)*7.5)
        if(candidates.length){assert.equal(candidates,t.nearby);mask|=1<<i}
      }
      return mask
    })
    const pool=t.heliosPool?{index:pools.heliosPools.indexOf(t.heliosPool),x:t.heliosPool.x,y:t.heliosPool.y,z:t.heliosPool.z,r:t.heliosPool.r}:null
    if(pool)assert(pool.index>=0)
    const floorRamps=(t.floorRamps??[]).map(r=>{const i=a.ramps.indexOf(r);assert(i>=0);return i})
    tiles.push({id,x,z,region:a.region(t.x,t.z),seed:t.seed,staticOwned:staticIDs(t.solids),staticNearby:staticIDs(t.nearby),wallRows,
      streetOwned:streetIDs(p.districts[id]),contactBins:Array.from({length:36},(_,k)=>streetIDs(p.contactsAt(x+(k%6+.5)*20,z+(Math.floor(k/6)+.5)*20))),pool,floorRamps})
  }
  // Existing shipped subset must be an exact projection, including ordered
  // collision candidates and the full Float32 payload of every admitted tile.
  for(const old of prior.tiles){
    const {heights:base64,...meta}=old
    assert.deepEqual(tiles[old.id],meta)
    assert(heights[old.id].equals(Buffer.from(base64,'base64')))
  }
  // Validate all wrapped boundaries in both axes; no seam interpolation or
  // collision approximation. Count each shared edge once.
  let seamWords=0
  for(let id=0;id<324;id++){
    const c=id%18,r=Math.floor(id/18),east=r*18+(c+1)%18,south=((r+1)%18)*18+c
    for(let n=0;n<side;n++){
      assert.equal(heights[id].readUInt32LE((n*side+40)*4),heights[east].readUInt32LE(n*side*4))
      assert.equal(heights[id].readUInt32LE((40*side+n)*4),heights[south].readUInt32LE(n*4))
      seamWords+=2
    }
  }
  assert.deepEqual(tiles.flatMap(t=>t.staticOwned).sort((a,b)=>a-b),Array.from({length:b.obstacles.length},(_,i)=>i))
  assert.deepEqual(tiles.flatMap(t=>t.streetOwned).sort((a,b)=>a-b),Array.from({length:p.sites.length},(_,i)=>i))
  // Retain original authored tags (including specialized shapes). Do not
  // flatten a mouth/canopy/stem/rock into a box, or claim any solver coverage.
  const staticRecords=b.obstacles.map(o=>JSON.parse(JSON.stringify(o)))
  const streetRecords=p.sites.map(o=>({...o,queryRange:foot.streetQueryRange(o.kind)}))
  const record={sourceRevision:pin,sourceTree:tree,tiles,staticRecords,streetRecords,ramps:a.ramps}
  const metadata=Buffer.from(JSON.stringify(record)+'\n')
  // Verify original static/street record identity and shape data survived
  // serialisation; compare the exact existing qualified record fields.
  for(const o of prior.staticRecords){
    const actual=staticRecords[o.serial]
    for(const [k,v] of Object.entries(o)){
      if(k==='rail'){
        const r=actual.mouthRail
        assert(r);assert.deepEqual(v,{gate:{index:r.g.index,id:r.g.id,pose:r.g.pose,layout:r.g.layout,x:r.g.x,z:r.g.z,dir:r.g.dir,roadWidth:r.g.roadWidth},
          side:r.side,from:r.from,to:r.to,c:r.c,s:r.s,hw:r.hw,hd:r.hd})
      }else assert.deepEqual(actual[k],v)
    }
  }
  for(const o of prior.streetRecords)assert.deepEqual(streetRecords[o.id],o)
  // Last Light's route graph asks for all 285 IDs. A tile-address
  // receipt is a necessary precondition only: live corner/solid/prop/ramp
  // and actual travel receipts still must come from the Stage.
  const light=await load('light-course'),nodes=light.lightStreets()
  const graph=nodes.map(n=>({id:n.id,x:n.x,z:n.z,links:n.links.map(q=>q.id)}))
  assert.equal(graph.length,285)
  assert.equal(graph.reduce((n,x)=>n+x.links.length,0),1042)
  const generated='// Generated from original lightStreets() BFS; preserve link order.\nimport Foundation\nextension NativeLightNodes {\n    static let original:[LightNode] = [\n'+graph.map(q=>'        .init(id:'+q.id+',x:'+q.x+',z:'+q.z+',links:['+q.links.join(',')+']),').join('\n')+'\n    ]\n}\n'
  assert.equal(generated,await readFile(new URL('../last-light/NativeLightNodes.generated.swift',import.meta.url),'utf8'))
  const admitted=new Set(prior.tiles.map(t=>t.id)),halo=(x,z)=>new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>b.chunkIndex(x+dx,z+dz))))
  const sorted=set=>[...set].sort((a,b)=>a-b)
  const nodeCoverage=graph.map(n=>({id:n.id,tiles:sorted(halo(n.x,n.z))}))
  const edgeCoverage=graph.flatMap(n=>n.links.map(to=>{
    const q=graph[to],ids=new Set()
    assert.equal(Math.abs(q.x-n.x)+Math.abs(q.z-n.z),120)
    for(let d=0;d<=120;d+=5)for(const id of halo(n.x+(q.x-n.x)*d/120,n.z+(q.z-n.z)*d/120))ids.add(id)
    return {from:n.id,to,tiles:sorted(ids)}
  }))
  const covered=rows=>rows.filter(r=>r.tiles.every(t=>admitted.has(t))).length
  const coverage=Buffer.from(JSON.stringify({sourceRevision:pin,sourceTree:tree,nodeCoverage,edgeCoverage,
    currentHeightHaloNodes:covered(nodeCoverage),currentHeightHaloEdges:covered(edgeCoverage),fullHeightDataOnly:true,liveGeometryQualified:false})+'\n')
  // Raw authored Float32 bend values are the exact hairpin street source.
  const bends=Buffer.alloc(a.bends.length*4)
  assert.equal(a.bends.length,720)
  for(let i=0;i<a.bends.length;i++)bends.writeFloatLE(a.bends[i],i*4)
  assert.equal(sha(bends),'2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8')
  // Non-lattice samples, crossings, wrapped world seam, and branch edges.
  // Source state is untouched; queries are original atlas functions.
  const positions=tiles.flatMap(t=>[[t.x+60.11,t.z+61.37],[t.x+.125,t.z+.875],[t.x+119.79,t.z+119.91],[t.x+38.713,t.z+22.917]])
  for(const x of [-1080,-1079.999,-660.0001,-660,-659.9999,-480,-300.0001,-300,-299.9999,1079.999,1080,3240])
    for(const z of [-1080,-1079.999,-60.5,0,127.123,1079.999,1080,3240])positions.push([x,z])
  const samples=positions.map(([x,z])=>{
    const gradient={};a.elevationGradient(x,z,gradient)
    return {x,z,height:a.elevation(x,z),gx:gradient.gx,gz:gradient.gz,street:a.street(x,z),owners:sorted(halo(x,z))}
  })
  const ground=Buffer.from(JSON.stringify({sourceRevision:pin,sourceTree:tree,samples})+'\n')
  const payload=Buffer.concat([header,...heights])
  const manifest=Buffer.from(JSON.stringify({version:1,sourceRevision:pin,sourceTree:tree,tileCount:324,tileBytes,fileBytes:payload.length,
    tiles:heights.map((b,id)=>({id,sha256:sha(b)}))})+'\n')
  await mkdir(out)
  for(const [name,data] of [['height.bin',payload],['height.json',manifest],['collision-source.json',metadata],['last-light-height-coverage.json',coverage],['bends.bin',bends],['ground-witness.json',ground]])await writeFile(join(out,name),data,{flag:'wx'})
  console.log('ASHLEY_CITY_FULL_SOURCE_PASS',JSON.stringify({tiles:324,heightWords:324*side*side,seamWords,priorTiles:prior.tiles.length,
    staticRecords:staticRecords.length,streetRecords:streetRecords.length,ramps:a.ramps.length,wallBins:324*256,streetBins:324*36,
    bytes:payload.length,base64HeightBytes:324*Math.ceil(tileBytes/3)*4,manifestBytes:manifest.length,
    heightSHA:sha(payload),manifestSHA:sha(manifest),metadataSHA:sha(metadata),metadataBytes:metadata.length,lastLightNodes:graph.length,lastLightEdges:edgeCoverage.length,oldHeightHaloNodes:covered(nodeCoverage),oldHeightHaloEdges:covered(edgeCoverage),coverageSHA:sha(coverage),groundSamples:samples.length,groundSHA:sha(ground),bendsSHA:sha(bends),liveAdmission:false}))
}finally{await rm(temp,{recursive:true,force:true})}
