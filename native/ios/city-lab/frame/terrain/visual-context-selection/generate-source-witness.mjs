// Test-only independent exact original source witness. No renderer or music.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const [regionsPath,witnessPath]=process.argv.slice(2)
assert(process.argv.length===4)
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const bits=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b.readUInt32LE()}
assert.equal(git('rev-parse',pin+':src'),tree)
const dir=await mkdtemp(join(tmpdir(),'city-selection-source-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json')
 execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(dir,'node_modules'),'dir')
 const pkg=JSON.parse(await readFile(join(dir,'package.json'))),three=JSON.parse(await readFile(join(deps,'three/package.json')))
 assert.equal(three.version,pkg.dependencies.three)
 const load=p=>import(pathToFileURL(join(dir,p)).href)
 const [T,grid,atlas,surface,v]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/grid.js'),load('src/city/atlas.js'),load('src/city/surface-tiles.js'),load('src/visibility.js')])
 assert.equal(T.REVISION,'187');assert.equal(atlas.cityVersion,4);assert.deepEqual([grid.size,grid.half,grid.block,grid.district,atlas.tiles,atlas.cell],[2160,1080,120,480,720,3])
 const areas=surface.terrainRegionSteps(false).next().value
 assert.equal(areas.length,1296)
 const regions=Buffer.alloc(1296*32)
 for(const [id,a] of areas.entries()){
   assert.equal(a.x,id%36*60-1050);assert.equal(a.z,Math.floor(id/36)*60-1050)
   assert.equal(Math.fround(a.low),a.low);assert.equal(Math.fround(a.high),a.high)
   const pad=31,courtX=a.x-grid.district,courtZ=a.z-grid.district,temple=a.x+grid.district
   const district=(Math.abs(a.x)<73+pad&&Math.abs(a.z)<73+pad)||(Math.abs(courtX)<218+pad&&Math.abs(courtZ)<249+pad)||(Math.abs(temple)<19.43+pad&&Math.abs(a.z)<247+pad)
   const flags=(a.flat?1:0)|(a.curved?2:0)|(district?4:0),i=id*32
   regions.writeFloatLE(a.low,i);regions.writeFloatLE(a.high,i+4);regions.writeDoubleLE(a.full,i+8);regions.writeDoubleLE(a.coarse,i+16);regions.writeUInt32LE(flags,i+24)
 }
 const scene=new T.Scene(),u={reach:{value:0},resolution:{value:new T.Vector2()}}
 const draw=surface.surfaceTiles(scene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial())
 assert.equal(scene.children.length,8)
 const templateRows=scene.children.slice(0,4).map(m=>[m.geometry.attributes.position.count,m.geometry.index.count])
 assert.deepEqual(templateRows,[[4,6],[441,2400],[197,936],[112,426]])
 const reachState=new v.Visibility({detail:{value:0}})
 const steps=[]
 function capture(label,x,z,dx,dz,{quality='eco',mode='auto',pressure=0,dt=0,width=852,height=393,fov=53,tick=0,eyeRise=2.32,lookRise=1,far=null}={}){
   reachState.mode=mode;reachState.update(dt,quality,pressure)
   u.reach.value=reachState.city;u.resolution.value.set(width,height)
   const y=atlas.elevation(x,z),eye=new T.Vector3(x-dx*6.14,y+eyeRise,z-dz*6.14)
   const camera=new T.PerspectiveCamera(fov,width/height,.23,far??reachState.skyline)
   camera.position.copy(eye);camera.lookAt(x+dx*18,y+lookRise,z+dz*18);camera.updateMatrixWorld(true)
   const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   function rows(){
     return scene.children.map(({geometry:g},bin)=>{
       const arr=g.attributes.tileOrigin.array,out=[]
       for(let j=0;j<g.instanceCount;j++){
         const wx=arr[2*j],wz=arr[2*j+1],col=(grid.wrap(wx)+1050)/60,row=(grid.wrap(wz)+1050)/60,id=row*36+col
         assert(Number.isInteger(id)&&id>=0&&id<1296)
         const owner=Math.floor(row/2)*18+Math.floor(col/2)
         out.push([id,owner,bits(wx),bits(wz)])
       }
       return out
     })
   }
   draw({x,z},frustum,eye);const selected=rows()
   // Same actual original draw, but its own direct Three AABB fallback
   // bypasses the row bounds shortcut. Exact complete rows are the oracle.
   const exact=new T.Frustum(...frustum.planes)
   exact.intersectsBox=function(box){return T.Frustum.prototype.intersectsBox.call(this,box)}
   draw({x,z},exact,eye);assert.deepEqual(rows(),selected,label+' exact vs source row bounds')
   assert.equal(new Set(selected.flat().map(a=>a[0])).size,selected.flat().length)
   const numbers={x,z,eye:eye.toArray(),planes:frustum.planes.map(p=>[...p.normal.toArray(),p.constant]),reach:reachState.city,width,height,tick}
   steps.push({label,...numbers,bins:selected})
 }
 for(const id of [169,170,171,187,188,189]){
   const x=id%18*120-1020,z=Math.floor(id/18)*120-1020
   for(const [heading,dx,dz] of [['E',1,0],['W',-1,0],['N',0,-1],['S',0,1]])capture('owner-'+id+'-'+heading,x,z,dx,dz,{far:915})
 }
 for(const z of [60,180])for(const x of [-120.01,-119.99])for(const [heading,dx] of [['E',1],['W',-1]])capture('west-seam-'+x+'-'+z+'-'+heading,x,z,dx,0,{far:915})
 for(const k of [0,-1,1])capture('torus-copy-'+k,-179+k*grid.size,61-k*grid.size,-1,0,{far:915})
 // Independently prove the first 35 original visibility rows match the
 // published X27 source-lock receipt, including original bin order.
 const prior=JSON.parse(git('show','2a4fddd0c5817cd05c99e63ab182ab2e11252231:native/ios/city-lab/frame/terrain/advanced-visual-source-qualification/ExpectedStaticSource.json'))
 assert.equal(prior.terrain.visibility.probes.length,35)
 for(const [i,p] of prior.terrain.visibility.probes.entries()){
   const actual=steps[i].bins.flatMap((rows,bin)=>rows.map(([id,owner])=>({id,owner,bin})))
   assert.equal(hash(Buffer.from(JSON.stringify(actual))),p.sourceOrderSHA256,p.label)
 }
 console.log('CITY_TERRAIN_X27_PRIOR_ORDER_PASS cases=35')
 // A controlled camera path spanning two actual source grid/torus seams,
 // both original Eco / Auto reaches, eased pressure, resized real frusta.
 for(let i=0;i<96;i++){
   const tick=100+i,x=-232+i*4.83,z=67+i*.618,angle=.11*i
   const [width,height]=[[852,393],[393,852],[1280,720],[667,375],[1024,1366],[3840,2160]][Math.floor(i/16)]
   capture('drive-camera-'+i,x,z,Math.sin(angle),Math.cos(angle),{tick,width,height,quality:i<48?'eco':'auto',pressure:i<24?2:i<72?0:1,dt:i%12===0?0:1/60})
 }
 for(let i=0;i<16;i++){
   const x=1068+i*1.7,z=-1075+i*2.15,angle=.4*i
   capture('world-seam-'+i,x,z,Math.cos(angle),Math.sin(angle),{tick:300+i,quality:i%2?'eco':'auto',pressure:0,width:i<8?852:1280,height:i<8?393:720})
 }
 // Repeated same-clock and same-coordinate views, with a different camera /
 // resolution and a deliberate numerical return. Real stage cuts remain a
 // separate caller authority, not inferred from these numbers.
 capture('same-clock-before',-119.99,60,1,0,{tick:999,quality:'auto',pressure:0})
 capture('same-clock-resize',-119.99,60,1,0,{tick:999,quality:'auto',pressure:0,width:393,height:852})
 capture('same-clock-rotate',-119.99,60,-1,0,{tick:999,quality:'auto',pressure:0})
 capture('same-clock-return',-119.99,60,1,0,{tick:999,quality:'auto',pressure:0})
 assert.deepEqual(steps.at(-1).bins,steps.at(-4).bins)
 assert.notDeepEqual(steps.at(-2).bins,steps.at(-1).bins)
 const coverage=Array.from({length:8},(_,i)=>steps.reduce((n,x)=>n+x.bins[i].length,0))
 assert(coverage.every(n=>n>0),'all original bins must be exercised')
 const witness={schema:1,sourceRevision:pin,sourceTree:tree,three:T.REVISION,node:process.version,v8:process.versions.v8,regionsSHA256:hash(regions),templateRows,coverage,steps}
 await writeFile(resolve(regionsPath),regions,{flag:'wx'})
 await writeFile(resolve(witnessPath),JSON.stringify(witness),{flag:'wx'})
 console.log('CITY_TERRAIN_ORIGINAL_SELECTION_PASS cases='+steps.length+' rows='+coverage.reduce((a,b)=>a+b,0)+' regionBytes='+regions.length+' regionSHA256='+hash(regions)+' witnessSHA256='+hash(Buffer.from(JSON.stringify(witness)))+' binCounts='+coverage.join(','))
}finally{await rm(dir,{recursive:true,force:true})}
