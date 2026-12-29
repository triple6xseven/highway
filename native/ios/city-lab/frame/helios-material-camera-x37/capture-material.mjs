import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,mkdtemp,rm,realpath,symlink,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {gzipSync,gunzipSync} from 'node:zlib'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),here=fileURLToPath(new URL('./',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim(),hash=b=>createHash('sha256').update(b).digest('hex')
const [output]=process.argv.slice(2);assert(output);assert.equal(git('rev-parse',pin+':src'),tree);assert.equal(process.version,'v24.24.0')
const witness=gunzipSync(await readFile(join(here,'../helios-render-coverage-x36/sampled-views.ndjson.gz')));assert.equal(hash(witness),'3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a')
const work=await mkdtemp(join(tmpdir(),'x37-source-material-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,air,grid,biomes,pockets,cars,drive,graphics,visibility,rain,conditions]=await Promise.all(['node_modules/three/build/three.module.js','src/city/air.js','src/city/atlas.js','src/city/biomes.js','src/city/pockets.js','src/cars.js','src/city/drive.js','src/graphics.js','src/visibility.js','src/rain.js','src/conditions.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(hash(await readFile(join(deps,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const B=Object.fromEntries(['view','air','biomes','pockets','paving','atlas'].map(x=>[x,git('rev-parse',pin+':src/city/'+x+'.js')]))
 const view=await readFile(join(work,'src/city/view.js'),'utf8'),world=await readFile(join(work,'src/world.js'),'utf8')
 const exact=(s,line)=>{assert(s.includes(line),line);return line}
 const before=new Function('u','p','g','dt','visibility',[exact(view,'u.clock.value+=dt'),exact(view,'u.reach.value=visibility.city'),exact(view,'u.horizonRange.value=Math.min(680,visibility.skyline)'),exact(view,'u.lift.value=p.airY'),exact(view,'u.carEye.value.set(p.brake,0,0)')].join('\n'))
 const graphicsApply=new Function('u','pressure','plan','quality','e',[exact(world,"u.detail.value=pressure||plan.eco?0:quality==='ultra'?2:quality==='high'||(quality==='auto'&&plan.scale>=1.8)?1:0"),exact(world,'u.fullMirror.value=pressure||plan.simple?0:1'),exact(world,"u.shadowRange.value=plan.shadows==='off'?0:pressure||plan.eco||plan.shadows==='near'?38:116"),exact(world,'u.playerShadow.value=+e.playerShadow')].join('\n'))
 const tide=new Function('u','g','reduced',exact(view,'u.tideTime.value=g.time*(reduced ? .31 : 1)'))
 const settings=graphics.normalizeGraphics({adaptiveQuality:false,experimental:{fisheyeMode:'off',playerShadow:false}}),plan=graphics.renderPlan({ios:true,android:false,tier:'standard'},'eco',settings)
 const scalar=value=>({value}),vec3=()=>scalar(new T.Vector3()),vec4=()=>scalar(new T.Vector4())
 function make(){
  const u={clock:scalar(0),flow:scalar(0),tideTime:scalar(0),abyss:scalar(0),magic:scalar(0),submerged:scalar(0),groundTint:vec3(),horizonColor:vec3(),fullMirror:scalar(1),detail:scalar(0),lampOrigin:vec4(),lampSpread:vec3(),carEye:vec3(),sonar:scalar(new T.Vector4(0,0,0,0)),choirChord:scalar(0),lift:scalar(0),courtPulse:scalar(0),shadowRange:scalar(116),playerShadow:scalar(0),resolution:scalar(new T.Vector2(896,414))}
  const scene=new T.Scene(),sky=air.makeAtmosphere(scene,u),r=rain.rainCurtain(u,{storm:()=>{}},true),vis=new visibility.Visibility(u);graphicsApply(u,0,plan,'eco',plan.experimental);vis.update(0,'eco',0)
  return{u,scene,sky,r,vis,camera:new T.PerspectiveCamera(),hero:cars.makeCar(0xc2cbd8,'hero',31,{},true)}
 }
 function masks(x,z){const q=((Math.round((z+660)/720)%3)+3)%3;return[biomes.influence(x,z,900,-660+720*q,238,270),...biomes.biomes.map(b=>biomes.influence(x,z,b.x,b.z)),...pockets.cityPockets.map(b=>pockets.pocketWeight(x,z,b)),grid.oceanDepth(x,z)]}
 const row4=v=>v.toArray().concat(0,0,0,0).slice(0,4)
 const raw=(u,camera)=>[row4(camera.position),...['zenith','haze','accent','marker','groundTint','lampOrigin','lampSpread','sonar','carEye','storm','squall'].map(n=>row4(u[n].value)),[u.clock.value,u.tideTime.value,u.submerged.value,u.abyss.value],[u.reach.value,u.horizonRange.value,u.twilight.value,u.detail.value],[u.fullMirror.value,u.lift.value,u.courtPulse.value,u.shadowRange.value],[u.playerShadow.value,u.choirChord.value,0,0]].map(v=>v.map(Math.fround))
 const palette=u=>[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value].map(Math.fround)
 const rows=JSON.parse('['+witness.toString().trim().split('\n').join(',')+']'),ctx=make()
 // The X36 controlled witness contains no authoritative sprung pose. Use
 // actual stock source mesh at a separately labelled controlled level pose
 // for lights (not replay/controller/physical admission).
 const probe=(x,z,eye,h=0)=>{
  const {u,scene,sky,r,vis,camera,hero}=ctx,base=grid.elevation(x,z),g={player:{x,z,nitro:0,airY:0,brake:0},time:0}
  const p=g.player;camera.position.fromArray(eye);hero.position.set(x,base,z);hero.rotation.set(0,-h,0);hero.updateMatrixWorld(true)
  before(u,p,g,0,vis);hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value);r.apply(scene,g,true,true,0);tide(u,g,true);sky(p,camera,true)
  const m=masks(x,z);assert(m.every(v=>v===0));const a=raw(u,camera);assert(a.flat().every(Number.isFinite))
  assert.deepEqual(a[8],[0,0,0,0]);return {x,z,base,heading:h,eye,sprung:hero.children[0].children[0].matrixWorld.toArray(),raw:a,sky:palette(u),wet:u.submerged.value,masks:m}
 }
 const source=rows.map(r=>probe(r.x,r.z,r.eye,r.h*Math.PI/4)),tiles=[133,134,135,136,151,154,169,170,171,187,188,189,190],summary={}
 // Every position in the closed rectangle +/-240 is outside these exact
 // source masks by their periodic AABB pretests. Reef depth is zero because
 // the minimum wrapped longitudinal distance from its centre is 600m.
 const periodicGap=(center,min=-240,max=240)=>Math.min(...[-2160,0,2160].map(t=>Math.max(0,min-center-t,center+t-max)))
 assert(periodicGap(900)>238+43)
 for(const b of biomes.biomes)assert(periodicGap(b.x)>220+43||periodicGap(b.z)>286+43,b.id)
 for(const b of pockets.cityPockets)assert(periodicGap(b.x)>=b.rx||periodicGap(b.z)>=b.rz,b.id)
 assert(periodicGap(-840)-550>5)
 // Warp derivative component bounds from original biomes.js. The wet
 // palette edges are <= .77 across all adjacent interpolation knots. The
 // cubic smoothstep Lipschitz bound is 1.5/.79, source skyAxis slope 1/480.
 // Round upward by using .0051 and .0058, as the earlier four-tile proof.
 const tau=Math.PI*2/2160,lx=.77*(1.5/.79)*(1+46*tau+172*tau)/480,lz=.77*(1.5/.79)*(235*tau+1+56*tau)/480
 assert(lx<.0051&&lz<.0058)
 const {u,camera,sky}=ctx;let cap=0,affected=0,gridCount=0,maxAt=[]
 for(const id of tiles){
  let high=0,at=[],bad=0;const cx=id%18*120-1080,cz=Math.floor(id/18)*120-1080
  for(let dz=0;dz<120;dz+=3)for(let dx=0;dx<120;dx+=3){const x=cx+dx,z=cz+dz;assert(masks(x,z).every(v=>v===0));sky({x,z},camera,true);const wet=u.submerged.value;gridCount++;if(wet>high){high=wet;at=[x,z]}if(wet>Math.fround(.122))bad++}
  summary[id]={high,at,bad};if(high>cap){cap=high;maxAt=at}affected+=bad
 }
 const bytes=Buffer.from(JSON.stringify({schema:1,pin,tree,sourceWitnessSHA:hash(witness),sourceFiles:B,source,summary,gridCount,cap,maxAt,affected,upperBound:cap+3*(.0051+.0058),wetCausticViews:source.filter(r=>r.wet>.15).length})+'\n')
 await writeFile(output,gzipSync(bytes,{level:9}));console.log(JSON.stringify({cap,maxAt,affected,gridCount,views:source.length,sourceWetMax:Math.max(...source.map(r=>r.wet)),viewWetRefused:source.filter(r=>r.wet>Math.fround(.122)).length,sha:hash(bytes),tiles:summary}))
}finally{await rm(work,{recursive:true,force:true})}
