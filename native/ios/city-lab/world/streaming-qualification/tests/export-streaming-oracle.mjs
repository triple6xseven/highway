// Actual pinned City data only. Generate the bounded Helios next-ring and
// a separate real torus seam witness, with original source record bytes.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const lockPath=fileURLToPath(new URL('../source-lock.json',import.meta.url))
const oldPath=fileURLToPath(new URL('../../fixtures/HeliosOrbitalTiles.json',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const [mode,ringPath,seamPath,oraclePath]=process.argv.slice(2)
assert(['--write-lock','--check'].includes(mode)&&ringPath&&seamPath&&oraclePath&&process.argv.length===6)
const dir=await mkdtemp(join(tmpdir(),'native-city-stream-pin-'))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const srcPaths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(dir,'src','city',name+'.js')).href)
try{
 const archive=join(dir,'src.tar');git('archive','-o',archive,pin,...srcPaths);execFileSync('tar',['-xf',archive,'-C',dir]);await writeFile(join(dir,'package.json'),'{"type":"module"}')
 const [a,b,p,w,pools,foot]=await Promise.all(['atlas','blocks','street-plan','walls','helios-pools','street-footprints'].map(load))
 assert.equal(a.cityVersion,4);assert.deepEqual([a.size,a.block,a.cell,a.tiles,b.chunks.length,b.obstacles.length,p.sites.length],[2160,120,3,720,324,1369,11310])
 const old=JSON.parse(await readFile(oldPath));assert.equal(old.sourceRevision,pin);assert.equal(old.sourceTree,tree)
 const ring=[151,152,153,154,169,170,171,172,187,188,189,190,205,206,207,208],seam=[7,162,179,313]
 const encode=o=>Buffer.from(JSON.stringify(o),'utf8')
 function records(map,street=false){return [...map].sort((a,b)=>a[0]-b[0]).map(([id,o])=>({id,...street?{queryRange:foot.streetQueryRange(o.kind)}:{},raw:encode(o).toString('base64')}))}
 function build(name,ids){
   const staticMap=new Map(),streetMap=new Map(),poolMap=new Map(),rampMap=new Map()
   function staticID(o){assert.equal(b.obstacles[o.serial],o);staticMap.set(o.serial,o);return o.serial}
   function streetID(o){assert.equal(p.sites[o.id],o);streetMap.set(o.id,o);return o.id}
   const tiles=ids.map(id=>{
     const t=b.chunks[id],x=t.x-60,z=t.z-60,col=id%18,row=Math.floor(id/18)
     assert.equal(b.chunkIndex(t.x,t.z),id);assert(Object.keys(t).every(k=>['x','z','solids','nearby','floorRamps','seed','heliosPool','walk','twilightMarket'].includes(k)),`unqualified tile source fields ${id}`)
     const heights=Buffer.alloc(41*41*4)
     for(let j=0;j<=40;j++)for(let i=0;i<=40;i++){
       const n=a.heights[((row*40+j)%a.tiles)*a.tiles+(col*40+i)%a.tiles]
       assert.equal(a.elevation(x+i*3,z+j*3),n);heights.writeFloatLE(n,(j*41+i)*4)
     }
     const staticOwned=t.solids.map(staticID),staticNearby=t.nearby.map(staticID)
     const wallRows=Array.from({length:16},(_,j)=>{let mask=0;for(let i=0;i<16;i++){
       const candidates=w.bodyWallCandidates(x+(i+.5)*7.5,z+(j+.5)*7.5)
       if(candidates.length){assert.equal(candidates,t.nearby);mask|=1<<i}
     }return mask})
     const streetOwned=p.districts[id].map(streetID),contactBins=Array.from({length:36},(_,k)=>p.contactsAt(x+(k%6+.5)*20,z+(Math.floor(k/6)+.5)*20).map(streetID))
     let pool=null;if(t.heliosPool){pool=pools.heliosPools.indexOf(t.heliosPool);assert(pool>=0);poolMap.set(pool,t.heliosPool)}
     const floorRamps=(t.floorRamps??[]).map(r=>{const index=a.ramps.indexOf(r);assert(index>=0);rampMap.set(index,r);return index})
     const extras=encode({walk:t.walk,twilightMarket:t.twilightMarket}).toString('base64')
     return {id,x,z,region:a.region(t.x,t.z),district:a.districtName(t.x,t.z),seed:t.seed,heights:heights.toString('base64'),staticOwned,staticNearby,wallRows,streetOwned,contactBins,pool,floorRamps,extras}
   })
   const data={schema:2,pack:name,sourceRevision:pin,sourceTree:tree,cityVersion:a.cityVersion,world:a.size,block:a.block,cell:a.cell,
      xAxis:'east',yAxis:'up',zAxis:'south',units:'metres',heading:'clockwiseFromNorth',totalChunks:b.chunks.length,totalStatic:b.obstacles.length,totalStreet:p.sites.length,
      tiles,staticRecords:records(staticMap),streetRecords:records(streetMap,true),poolRecords:records(poolMap),rampRecords:records(rampMap)}
   const text=JSON.stringify(data)+'\n'
   const summary={pack:name,ids,bytes:Buffer.byteLength(text),sha256:hash(text),heightBytes:tiles.length*41*41*4,
     staticRecords:data.staticRecords.length,streetRecords:data.streetRecords.length,poolIDs:data.poolRecords.map(r=>r.id),rampIDs:data.rampRecords.map(r=>r.id),
     tileRecords:tiles.map(t=>({id:t.id,region:t.region,district:t.district,seed:t.seed,heightSHA256:hash(Buffer.from(t.heights,'base64')),metadataSHA256:hash(JSON.stringify({...t,heights:undefined}))})),
     staticSHA256:hash(JSON.stringify(data.staticRecords)),streetSHA256:hash(JSON.stringify(data.streetRecords)),poolSHA256:hash(JSON.stringify(data.poolRecords)),rampSHA256:hash(JSON.stringify(data.rampRecords))}
   const inside=(x,z)=>ids.includes(b.chunkIndex(x,z)),probes=[]
   function probe(x,z){if(!inside(x,z))return;const g={};if([inside(x+1,z),inside(x-1,z),inside(x,z+1),inside(x,z-1)].every(Boolean))a.elevationGradient(x,z,g)
     probes.push({x,z,id:b.chunkIndex(x,z),height:a.elevation(x,z),street:a.street(x,z),gradient:Object.hasOwn(g,'gx')?g:null,
       nearby:b.solidsAt(x,z).map(o=>o.serial),walls:w.bodyWallCandidates(x,z).map(o=>o.serial),contacts:p.contactsAt(x,z).map(o=>o.id)})}
   for(const t of tiles){
     for(let j=0;j<16;j++)for(let i=0;i<16;i++)probe(t.x+(i+.5)*7.5,t.z+(j+.5)*7.5)
     for(let j=0;j<6;j++)for(let i=0;i<6;i++)probe(t.x+(i+.5)*20,t.z+(j+.5)*20)
     for(let j=0;j<40;j+=4)for(let i=0;i<40;i+=4){probe(t.x+i*3,t.z+j*3);probe(t.x+i*3+1.5,t.z+j*3+1.5)}
   }
   const lattice=tiles.map(t=>{const bytes=Buffer.from(t.heights,'base64');return {id:t.id,words:Array.from({length:1681},(_,i)=>bytes.readUInt32LE(i*4)),extrasSHA256:hash(Buffer.from(t.extras,'base64'))}})
   const edges=tiles.flatMap(t=>{
     const col=t.id%18,row=Math.floor(t.id/18),x=t.x,z=t.z
     return [[`ns:${col}:${row}`,x,z,x,z+120],[`ns:${(col+1)%18}:${row}`,x+120,z,x+120,z+120],[`ew:${row}:${col}`,x,z,x+120,z],[`ew:${(row+1)%18}:${col}`,x,z+120,x+120,z+120]].map(([key,x0,z0,x1,z1])=>{
       const h=Buffer.alloc(4),words=Array.from({length:41},(_,i)=>{const x=x0+(x1-x0)*i/40,z=z0+(z1-z0)*i/40;assert.equal(a.street(x,z),0);h.writeFloatLE(a.elevation(x,z));return h.readUInt32LE(0)});return {tile:t.id,key,x0,z0,x1,z1,words}
     })
   })
   const seams=[]
   for(const t of tiles){const col=t.id%18,row=Math.floor(t.id/18),east=row*18+(col+1)%18,south=((row+1)%18)*18+col
     if(ids.includes(east)){
       seams.push({from:t.id,to:east,key:`ns:${(col+1)%18}:${row}`,wrap:col===17})
       for(let n=0;n<40;n++)for(const d of [-1e-7,0,1e-7])probe(t.x+120+d,t.z+(n+.31)*3)
     }
     if(ids.includes(south)){
       seams.push({from:t.id,to:south,key:`ew:${(row+1)%18}:${col}`,wrap:row===17})
       for(let n=0;n<40;n++)for(const d of [-1e-7,0,1e-7])probe(t.x+(n+.37)*3,t.z+120+d)
     }
   }
   let seed=0x5ca7a321;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
   for(const t of tiles)for(let n=0;n<128;n++){const x=t.x+120*rng(),z=t.z+120*rng();probe(x,z);if(n%31===0)probe(x+2160*(n%2?1:-2),z+2160)}
   const route=[]
   function routePoint(x,z,dx,dz,road,lane){
     const samples=[[x,z],[x-1,z-1],[x-1,z+1],[x+1,z-1],[x+1,z+1],[x-1,z],[x+1,z],[x,z-1],[x,z+1],[x+9*dx,z+9*dz],[x-9*dx,z-9*dz]]
     assert(samples.every(([x,z])=>inside(x,z)),`route outside actual ${name} ${x},${z}`)
     if(road)assert.equal(a.street(x,z),0,'authentic source street centreline')
     const required=[...new Set(samples.map(([x,z])=>b.chunkIndex(x,z)))].sort((a,b)=>a-b);assert(required.length<=4)
     const g={};a.elevationGradient(x,z,g)
     route.push({x,z,dx,dz,road,lane,required,id:b.chunkIndex(x,z),height:a.elevation(x,z),street:a.street(x,z),gradient:g,
       forward:a.elevation(x+9*dx,z+9*dz),back:a.elevation(x-9*dx,z-9*dz),nearby:b.solidsAt(x,z).map(o=>o.serial),walls:w.bodyWallCandidates(x,z).map(o=>o.serial),contacts:p.contactsAt(x,z).map(o=>o.id)})
   }
   if(name==='heliosRing'){
     // Stored actual spatial samples, not simulated vehicle movement.
     // Continuous source grid-centreline route across all four old outer
     // boundaries, including north ramp and southern region change, with
     // independently required physical centre/gradient/lookahead tiles.
     const points=[[0,127],[0,-90],[0,0],[210,0],[120,0],[120,330],[120,240],[-210,240],[-120,240],[-120,-90],[-120,120],[0,120],[0,127]]
     for(let k=0;k<points.length-1;k++){const [x0,z0]=points[k],[x1,z1]=points[k+1],dx=Math.sign(x1-x0),dz=Math.sign(z1-z0),len=Math.abs(x1-x0)+Math.abs(z1-z0);for(let n=0;n<len;n+=3)routePoint(x0+n*dx,z0+n*dz,dx,dz,true,"helios");routePoint(x1,z1,dx,dz,true,"helios")}
   }else{
     // GENUINE global torus seam at +1080/-1080, not just aliases of
     // Helios. This is data-only crossing at real z60, not a road drive.
     for(let x=1040;x<=1120;x++)routePoint(x,60,1,0,false,"eastWest")
     for(let x=1120;x>=1040;x--)routePoint(x,60,-1,0,false,"eastWest")
     // Separate actual north/south wrap witness, whose shared seam has
     // genuine nonzero terrain heights. Never join these disjoint routes
     // into a purported continuous drive across the whole City.
     for(let z=1040;z<=1120;z++)routePoint(-180,z,0,1,false,"northSouth")
     for(let z=1120;z>=1040;z--)routePoint(-180,z,0,-1,false,"northSouth")
   }
   const recordProof=type=>data[type].map(r=>({id:r.id,sha256:hash(Buffer.from(r.raw,'base64'))}))
   return {text,summary,observed:{name,probes,lattice,edges,seams,route,staticRecords:recordProof('staticRecords'),streetRecords:recordProof('streetRecords'),poolRecords:recordProof('poolRecords'),rampRecords:recordProof('rampRecords')}}
 }
 const r=build('heliosRing',ring),s=build('torusSeam',seam)
 const expanded=JSON.parse(r.text),byID=new Map(expanded.tiles.map(t=>[t.id,t]))
 // The old exact four source cells must remain byte-identical in height
 // and all source membership channels. No mutation of the committed v1.
 for(const t of old.tiles){const n=byID.get(t.id);for(const field of ['id','x','z','region','seed','heights','staticOwned','staticNearby','wallRows','streetOwned','contactBins','floorRamps'])assert.deepEqual(n[field],t[field],`v1 ${t.id}/${field}`)
   if(t.pool){const pool=JSON.parse(Buffer.from(expanded.poolRecords.find(r=>r.id===n.pool).raw,'base64'));assert.deepEqual(t.pool,{index:n.pool,x:pool.x,y:pool.y,z:pool.z,r:pool.r})}else assert.equal(n.pool,null)
 }
 for(const oldRecord of old.staticRecords){const now=JSON.parse(Buffer.from(expanded.staticRecords.find(r=>r.id===oldRecord.serial).raw,'base64'));for(const [k,v] of Object.entries(oldRecord)){
   if(k==='rail'){const rail=now.mouthRail;assert(rail);for(const [rk,rv] of Object.entries(v))if(rk==='gate'){for(const [gk,gv] of Object.entries(rv))assert.deepEqual(rail.g[gk],gv)}else assert.deepEqual(rail[rk],rv)}else assert.deepEqual(now[k],v)
 }}
 for(const oldRecord of old.streetRecords){const item=expanded.streetRecords.find(r=>r.id===oldRecord.id),now=JSON.parse(Buffer.from(item.raw,'base64'));for(const [k,v] of Object.entries(oldRecord))assert.deepEqual(k==='queryRange'?item.queryRange:now[k],v)}
 const lock={schema:2,sourceRevision:pin,sourceTree:tree,oldFourSHA256:hash(await readFile(oldPath)),packs:[r.summary,s.summary]}
 const lockText=JSON.stringify(lock,null,2)+'\n'
 if(mode==='--write-lock')await writeFile(lockPath,lockText)
 else assert.equal(await readFile(lockPath,'utf8'),lockText,'exact actual source archive content lock')
 await writeFile(ringPath,r.text);await writeFile(seamPath,s.text);await writeFile(oraclePath,JSON.stringify({pin,tree,oldFourSHA256:lock.oldFourSHA256,packs:[r.observed,s.observed]}))
 for(const p of [r,s])console.log('CITY_STREAM_SOURCE',JSON.stringify({pack:p.summary.pack,tiles:p.summary.ids,bytes:p.summary.bytes,sha256:p.summary.sha256,heightBytes:p.summary.heightBytes,static:p.summary.staticRecords,street:p.summary.streetRecords,pools:p.summary.poolIDs,ramps:p.summary.rampIDs,probes:p.observed.probes.length,gradient:p.observed.probes.filter(r=>r.gradient).length,seams:p.observed.seams.length,wrapSeams:p.observed.seams.filter(r=>r.wrap).length,route:p.observed.route.length}))
}finally{await rm(dir,{recursive:true,force:true})}
