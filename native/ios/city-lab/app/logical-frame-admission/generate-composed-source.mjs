// Actual original City physical replay and shared wide Three frustum.
// Draw terrain/street CPU geometry; moving traffic rows are the independently
// sealed original X27 output from this same exact trace and same camera.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdtemp,realpath,symlink,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
assert.equal(process.platform+' '+process.arch+' '+process.version+' '+process.versions.v8,'linux x64 v24.24.0 13.6.233.17-node.66')
const [file,out]=process.argv.slice(2),bytes=await readFile(file)
const hash=v=>createHash('sha256').update(v).digest('hex')
assert.equal(hash(bytes),'773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736')
const source=JSON.parse(bytes);assert.equal(source.sourceRevision,pin);assert.equal(source.sourceTree,tree)
const dir=await mkdtemp(join(tmpdir(),'x30-logical-camera-'))
const visual=[170,171,188,189],width=852,height=393,dt=1/120
const positions={'west-return':[-85,112,-Math.PI/2],'truck-patch':[-85,105,-Math.PI/2],'parked-hit':[-40,42,0],'same-position-warp':null}
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules')); await symlink(deps,join(dir,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(dir,p)).href)
 const [T,grid,surface,blocks,plan,street,drive,conditions]=await Promise.all(['node_modules/three/build/three.module.js','src/city/grid.js','src/city/surface-tiles.js','src/city/blocks.js','src/city/street-plan.js','src/city/street-view.js','src/city/drive.js','src/conditions.js'].map(load))
 assert.equal(T.REVISION,'187')
 const terrainScene=new T.Scene(),u={reach:{value:400},resolution:{value:new T.Vector2(width,height)}}
 const terrain=surface.surfaceTiles(terrainScene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial()),draws=[]
 const bits=a=>Array.from(new Uint32Array(Float32Array.from(a).buffer))
 const owned=new Set(plan.sites.filter(o=>visual.includes(blocks.chunkIndex(o.x,o.z))&&plan.streetKinds.includes(o.kind)).map(o=>o.id));assert.equal(owned.size,140)
 let frames=0,terrainCount=0,streetCount=0,trafficCount=0,outside=0
 for(const tr of source.traces){
  const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(positions[tr.name])assert(g.travel('orbital',0,{x:positions[tr.name][0],z:positions[tr.name][1],azimuth:positions[tr.name][2]}))
  const streetScene=new T.Scene(),generator=street.makeStreetProps(streetScene,u,()=>{})
  let step=generator.next();while(!step.done)step=generator.next();const drawStreet=step.value,names=[...plan.streetKinds,'farLamp'],meshes=streetScene.children.filter(o=>o.isInstancedMesh)
  assert.equal(meshes.length,names.length)
  function state(ticks){return {ticks,time:g.time,warp:g.warps,x:g.player.x,z:g.player.z,owner:blocks.chunkIndex(g.player.x,g.player.z),destroyed:g.trafficFlow.destroyed}}
  let at=0,traceFrames=[]
  function sample(tick,phase){
   while(at<tr.frames.length&&tr.frames[at].state.ticks===tick&&tr.frames[at].phase===phase){
    const original=tr.frames[at++],s=state(tick);assert.deepEqual(s,original.state)
    const v=original.views.find(x=>x.name==='wide');assert(v);assert.deepEqual([v.query.reach,v.query.eco,v.query.quiet],[400,false,false])
    const {x,z}=g.player,c=new T.OrthographicCamera(-340,340,340,-340,.1,800)
    c.up.set(0,0,1);c.position.set(x,500,z);c.lookAt(x,0,z);c.updateMatrixWorld(true)
    const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
    const planes=f.planes.map(p=>[...p.normal.toArray(),p.constant])
    assert.deepEqual(planes,v.query.planes.map(p=>[p.x,p.y,p.z,p.c]))
    terrain({x,z},f,c.position)
    const bins=terrainScene.children.map(({geometry:d})=>Array.from({length:d.instanceCount},(_,i)=>{
      const a=d.attributes.tileOrigin.array,wx=a[2*i],wz=a[2*i+1],col=(grid.wrap(wx)+1050)/60,row=(grid.wrap(wz)+1050)/60
      return [row*36+col,Math.floor(row/2)*18+Math.floor(col/2),...bits([wx,wz])]
    }))
    drawStreet(g,c,f,false,true,false);const streetRows=[]
    for(const [b,m] of meshes.entries())for(let j=0;j<m.count;j++){
      const mat=m.instanceMatrix.array.subarray(j*16,j*16+16),id=Math.round(mat[7]/.039)
      if(!owned.has(id))continue
      streetRows.push({id,batch:names[b],matrix:bits(mat),palette:bits(m.instanceColor.array.subarray(j*3,j*3+3)),event:bits(m.geometry.getAttribute('event').array.subarray(j*4,j*4+4))})
    }
    const trafficRows=v.rows.map(r=>({id:r.id,truck:r.truck,words:r.words}))
    traceFrames.push({phase,state:s,eye:c.position.toArray(),planes,reach:400,width,height,bins,streetRows,trafficRows})
    frames++;terrainCount+=bins.flat().length;streetCount+=streetRows.length;trafficCount+=trafficRows.filter(r=>r.words).length;if(!visual.includes(s.owner))outside++
   }
  }
  assert.deepEqual(state(0),tr.initial)
  sample(0,'initial')
  let recovered=false
  for(const [i,row] of tr.commands.entries()){
   if(tr.recover?.tick===i&&!recovered){
    sample(i,'beforeRecover');assert.deepEqual(state(i),tr.recover.before)
    const spot=g.recoveryPoint();assert(spot);assert(g.travel(g.lastStop,0,{...spot,vista:g.lastVista}));g.player.invulnerable=2
    assert.deepEqual(state(i),tr.recover.after);recovered=true;sample(i,'afterRecover')
   }
   g.step(dt,row.command);assert.deepEqual(state(i+1),row.state);sample(i+1,'tick')
  }
  assert.equal(at,tr.frames.length);draws.push({name:tr.name,start:tr.start,frames:traceFrames,commands:tr.commands,recover:tr.recover})
 }
 assert.equal(frames,59);const contents=JSON.stringify({pin,tree,draws})
 await writeFile(resolve(out),contents,{flag:'wx'})
 console.log('CITY_X30_SOURCE_PASS '+JSON.stringify({frames,terrainCount,streetCount,trafficCount,outside,bytes:Buffer.byteLength(contents),sha256:hash(contents)}))
}finally{await rm(dir,{recursive:true,force:true})}
