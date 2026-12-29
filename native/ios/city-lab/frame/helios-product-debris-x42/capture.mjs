// Source-only archive and exact original Three CPU draw observation.
// No source shader replacement, invented burst or altered physics.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,symlink,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const [out,threeRoot,componentPath]=process.argv.slice(2)
assert.equal(process.argv.length,5,'OUTPUT_DIR THREE_DIR EXACT_ORIGINAL_TRAFFIC_COMPONENT')
assert.equal(process.version+' '+process.platform+' '+process.arch+' '+process.versions.v8,'v24.24.0 linux x64 13.6.233.17-node.66')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=x=>createHash('sha256').update(x).digest('hex')
const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024})
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
const componentBytes=await readFile(componentPath)
assert.equal(sha(componentBytes),'22fa81be425aeb14a56ccc1684f1ac155374138a91ad8a2fd21d28b2c04b73e1')
const component=JSON.parse(componentBytes),three=await realpath(resolve(threeRoot))
assert.equal(JSON.parse(await readFile(join(three,'package.json'))).version,'0.187.0')
const work=await mkdtemp(join(tmpdir(),'x42-debris-source-'));await mkdir(out,{recursive:true})
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').toString().trim().split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths);exec('tar',['-xf',join(work,'src.tar'),'-C',work])
 await writeFile(join(work,'package.json'),'{"type":"module"}')
 await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir')
 const load=n=>import(pathToFileURL(join(work,n)).href)
 const [T,drive,conds,moving,blocks]=await Promise.all(['node_modules/three/build/three.module.js',
  ...['city/drive','conditions','city/traffic-view','city/blocks'].map(n=>'src/'+n+'.js')].map(load))
 assert.equal(T.REVISION,'187')
 const scene=new T.Scene(),u={reach:{value:300},pcFullEffects:{value:false}},update=moving.makeCityTraffic(scene,u),[sedan,truck,chips]=scene.children
 assert.equal(chips.geometry.type,'IcosahedronGeometry')
 assert.equal(chips.geometry.parameters.radius,.27);assert.equal(chips.geometry.parameters.detail,0)
 assert.equal(chips.geometry.index,null);assert.equal(chips.instanceMatrix.count,60);assert.equal(chips.geometry.attributes.position.count,60)
 assert(chips.material.isMeshBasicMaterial);assert.equal(chips.material.color.getHex(),0xffffff)
 assert.equal(chips.material.side,T.FrontSide);assert.equal(chips.material.transparent,false);assert.equal(chips.material.opacity,1)
 assert.equal(chips.material.depthWrite,true);assert.equal(chips.material.depthTest,true);assert.equal(chips.material.depthFunc,T.LessEqualDepth)
 assert.equal(chips.material.toneMapped,true);assert.equal(chips.material.blending,T.NormalBlending)
 assert.equal(chips.frustumCulled,false);assert.equal(chips.renderOrder,0)
 const pos=chips.geometry.attributes.position.array
 assert(pos instanceof Float32Array)
 const u32=a=>Array.from(new Uint32Array(a.buffer,a.byteOffset,a.length)),raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 const rawInput={throttle:.55,brake:0,steer:0,handbrake:0,nitro:false}
 const g=new drive.City(668,31,'sport');conds.setWeather(g,'clear');assert(g.travel('orbital',0,{x:-85,z:105,azimuth:-Math.PI/2}))
 const stats={frames:0,rows:0,normal:0,eco:0,quiet:0,maxRows:0},live=[],componentCases=[]
 function sample(game,eco,quiet,clip){
  const frustum=new T.Frustum().setFromProjectionMatrix(clip)
  update(game,frustum,eco,quiet)
  assert.equal(chips.visible,chips.count>0)
  const words=u32(chips.instanceMatrix.array.subarray(0,chips.count*16))
  const colors=chips.count?u32(chips.instanceColor.array.subarray(0,chips.count*3)):[]
  const ids=[]
  if(!quiet)for(const b of game.trafficFlow.bursts){const age=game.trafficFlow.clock-b.at;if(age<0||age>1.25)continue;for(let i=0;i<(eco?5:10);i++)ids.push({id:b.id,fragment:i})}
  assert.equal(ids.length,chips.count);assert.equal(words.length,ids.length*16);assert.equal(colors.length,ids.length*3)
  stats.frames++;stats.rows+=ids.length;stats.maxRows=Math.max(stats.maxRows,ids.length)
  if(quiet)stats.quiet++;else if(eco)stats.eco++;else stats.normal++
  return {query:{reach:300,eco,quiet,planes:frustum.planes.map(p=>({x:p.normal.x,y:p.normal.y,z:p.normal.z,c:p.constant}))},ids,words,colors}
 }
 function camera(x,z,y=0,half=32){
  const c=new T.OrthographicCamera(-half,half,half,-half,.1,120)
  c.up.set(0,0,-1);c.position.set(x,y+60,z);c.lookAt(x,y,z);c.updateMatrixWorld(true)
  return {eye:c.position.toArray(),projection:c.projectionMatrix.toArray(),view:c.matrixWorldInverse.toArray(),clip:new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)}
 }
 const burstFields=b=>({id:b.id,x:b.x,y:b.y,z:b.z,at:b.at,speed:b.speed})
 let palette
 for(let tick=0;tick<=480;tick++){
  if(tick)g.step(1/120,rawInput)
  const {x,z,altitude:y}=g.player
  const bursts=g.trafficFlow.bursts.map(burstFields),entry={tick,x,z,clock:g.trafficFlow.clock,warp:g.warps,owner:blocks.chunkIndex(x,z),raw:tick?rawInput:null,bursts,views:[]}
  if([0,284,285,286,350,435,436,441,442,460,480].includes(tick)){
   // Controlled camera at true original player position. A moving source
   // debris layer uses no camera-culling decision; selected raster views
   // retain this exact Three projection, not a fake in-game screenshot.
   const c=camera(x,z,y),profiles=[[false,false],[true,false],[false,true],[true,true]]
   for(const [eco,quiet] of profiles){
    const s=sample(g,eco,quiet,c.clip)
    entry.views.push({...s,projection:c.projection,view:c.view,eye:c.eye,clip:c.clip.toArray()})
    if(tick===285&&!eco&&!quiet)palette=s.colors.slice(0,30)
   }
  }
  live.push(entry)
 }
 assert(palette?.length===30)
 assert.deepEqual(live[285].bursts.map(b=>b.id),[209]);assert.equal(live[285].views[0].ids.length,10)
 assert.equal(live[435].views[0].ids.length,10);assert.equal(live[436].views[0].ids.length,0)
 assert.equal(live[441].bursts.length,1);assert.equal(live[442].bursts.length,0)
 // Actual original TrafficPasses update component tapes. These are source
 // diagnostic states, not actual additional uninterrupted native drives.
 // They include parked ID>288, six-burst FIFO, hidden expiry, and all
 // exact source palette groups; no manufactured ledger entry is used.
 for(const name of ['direct-original-parked-lifetime','direct-moving-hidden-expiry','direct-source-six-burst-fifo']){
  const t=component.traces.find(t=>t.name===name);assert(t)
  for(const [i,r] of t.rows.entries()){
   const p=r.output.support,history=r.history,bursts=history.bursts.map(burstFields)
   const flow={clock:history.clock,bursts,hiddenUntil:new Float64Array(288)}
   history.hiddenUntil.forEach(m=>{flow.hiddenUntil[m.id]=m.value})
   const game={player:p,trafficFlow:flow},c=camera(p.x,p.z,p.altitude),views=[]
   for(const [eco,quiet] of [[false,false],[true,false],[false,true]])views.push(sample(game,eco,quiet,c.clip))
   componentCases.push({name,row:i+1,x:p.x,z:p.z,clock:history.clock,bursts,views})
  }
 }
 assert.equal(stats.maxRows,60)
 // Discrete angle terms are precisely the original i*2.399+burst.id.
 // Use the source V8 Double operations, not a platform trig fallback or
 // widening the physics reference's explicitly bounded ±128 domain.
 const terms=new Float64Array(351*10*4)
 for(let id=0;id<351;id++)for(let i=0;i<10;i++){
  const a=i*2.399+id,b=(id*10+i)*4
  terms.set([Math.cos(a),Math.sin(a),Math.cos(a/2),Math.sin(a/2)],b)
 }
 const ints=Buffer.alloc(24);[1,60,60,351,10,4].forEach((v,i)=>ints.writeUInt32LE(v,i*4))
 const payload=Buffer.concat([Buffer.from('HWDEBR1\0'),ints,Buffer.from(pin),Buffer.from(tree),raw(pos),raw(Uint32Array.from(palette)),raw(terms)])
 const oracle=JSON.stringify({pin,tree,componentSHA:sha(componentBytes),packSHA:sha(payload),stats,live,componentCases})+'\n'
 await writeFile(join(out,'Debris.native.bin'),payload,{flag:'wx'})
 await writeFile(join(out,'oracle.json'),oracle,{flag:'wx'})
 console.log('X42_DEBRIS_SOURCE',JSON.stringify({bytes:payload.length,pack:sha(payload),oracle:sha(oracle),...stats,liveTicks:480,components:componentCases.length}))
}finally{await rm(work,{recursive:true,force:true})}
