// X33: source objects, original Three projectObject and WebGLRenderList.
// CPU draw-list qualification, NOT a WebGL context, GPU pixels or full game.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {greenSnapshot} from '../../world/vehicle-green-start/tests/green-start-witnesses.mjs'
import {checkpointSnapshot,createRecoveryWitness} from '../../world/vehicle-checkpoint/tests/checkpoint-witnesses.mjs'
import {performRecover} from '../../world/vehicle-recover-transition/tests/recover-witnesses.mjs'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),hash=b=>createHash('sha256').update(b).digest('hex')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const originalSHA='02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7',advancedSHA='af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e'
const [recoverPath,advancedPath,output]=process.argv.slice(2)
assert(process.argv.length===5&&recoverPath&&advancedPath&&output)
assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(endianness(),'LE')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const original=await readFile(recoverPath),advanced=await readFile(advancedPath)
assert.equal(original.length,66157197);assert.equal(hash(original),originalSHA)
assert.equal(advanced.length,14876247);assert.equal(hash(advanced),advancedSHA)
const tape=JSON.parse(original),poses=JSON.parse(advanced)
assert.equal(tape.sourceRevision,pin);assert.equal(poses.pin,pin)
const temp=await mkdtemp(join(tmpdir(),'x33-source-render-list-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(temp,'src.tar'),pin,...paths,'package.json','package-lock.json')
 execFileSync('tar',['-xf',join(temp,'src.tar'),'-C',temp])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(temp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(temp,p)).href)
 assert.equal(hash(await readFile(join(modules,'three/build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
 assert.equal(hash(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const [T,renderLists,cars,garage,air,paving,street,traffic,drive,conditions,blocks,grid,rampWalls]=await Promise.all([
  'node_modules/three/build/three.module.js','node_modules/three/src/renderers/webgl/WebGLRenderLists.js','src/cars.js','src/garage.js','src/city/air.js','src/city/paving.js','src/city/street-view.js','src/city/traffic-view.js','src/city/drive.js','src/conditions.js','src/city/blocks.js','src/city/atlas.js','src/city/ramp-walls.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(grid.cityVersion,4)
 const between=(text,start,end)=>{const a=text.indexOf(start),b=text.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return text.slice(a,b)}
 const renderer=await readFile(join(modules,'three/src/renderers/WebGLRenderer.js'),'utf8')
 const listsText=await readFile(join(modules,'three/src/renderers/webgl/WebGLRenderLists.js'),'utf8')
 const programs=await readFile(join(modules,'three/src/renderers/webgl/WebGLPrograms.js'),'utf8')
 const stateSource=await readFile(join(modules,'three/src/renderers/webgl/WebGLState.js'),'utf8')
 const lens=await readFile(join(temp,'src/lens.js'),'utf8'),world=await readFile(join(temp,'src/world.js'),'utf8'),view=await readFile(join(temp,'src/city/view.js'),'utf8')
 const graphics=await readFile(join(temp,'src/graphics.js'),'utf8')
 for(const s of ['heroSky=Object.assign(Object.create(replaySky),{closeCarDetail:true})','makeCar(0xff3721,\'hero\',index,heroSky,true)'])assert(world.includes(s),s)
 assert(graphics.includes('playerShadow:false'))
 assert(view.includes("if(hero.parent!==scene)scene.add(hero)"))
 assert(view.includes('town.add(...scene.children)'))
 assert(view.includes('sky(p,camera,eco)'))
 assert(view.includes('props(g,camera,frustum,eco,reduced,'))
 assert(view.includes('ground(p,frustum,camera.position)'))
 assert(view.includes('traffic(g,frustum,eco,reduced)'))
 assert(lens.includes('const type=format?.hdr?T.HalfFloatType:T.UnsignedByteType'))
 assert(lens.includes('renderer.setRenderTarget(target)')&&lens.includes('renderer.render(scene,view)'))
 assert(lens.includes('gl_FragColor=sRGBTransferOETF(image)'))
 assert(renderer.includes('if ( opaqueObjects.length > 0 ) renderObjects( opaqueObjects, scene, camera );'))
 assert(renderer.includes('if ( transparentObjects.length > 0 ) renderObjects( transparentObjects, scene, camera );'))
 assert(programs.includes('currentRenderTarget.isXRRenderTarget === true ? currentRenderTarget.texture.colorSpace : ColorManagement.workingColorSpace'))
 assert(stateSource.includes('gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE );'))
 const targetLine=between(lens,'  const target=new T.WebGLRenderTarget','  const gl=renderer.getContext()')
 const target=new Function('T',targetLine+'\nreturn target;')(T)
 assert.equal(target.texture.type,T.UnsignedByteType);assert.equal(target.depthBuffer,true);assert.equal(T.ColorManagement.workingColorSpace,T.LinearSRGBColorSpace)
 const projectionText=between(renderer,'\t\tfunction projectObject(','\t\tfunction renderScene(')
 // Exact engine traversal/culling/sort-Z source. objects.update's actual
 // GPU allocation is irrelevant to render lists and is not executed;
 // return the actual source geometry the engine would register.
 const project=new Function('currentRenderList','_frustum','_frustumArray','_vector4','_projScreenMatrix','objects','currentRenderState',
  projectionText+'\nreturn projectObject;')
 const plain=x=>JSON.parse(JSON.stringify(x))
 const snapScript=await readFile(join(root,'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'),'utf8')
 const stock=new drive.City(668,31,'sport').setup
 const {fresh,snapshot}=new Function('assert','drive','conditions','blocks','greenSnapshot','checkpointSnapshot','setup','streetMode','trafficMode','greenMode','checkpointMode','recoverMode','westMode',
  between(snapScript,' function city(start)',' const recovery=')+between(snapScript,' const state=',' const traces=[]')+'\nreturn {fresh,snapshot};'
 )(assert,drive,conditions,blocks,greenSnapshot,checkpointSnapshot,stock,true,true,true,true,true,false)
 const recovery=createRecoveryWitness({drive,blocks,atlas:grid,rampWalls})
 const scene=new T.Scene();scene.fog=new T.Fog(0x26193f,1600,2000)
 const scalar=value=>({value}),vec3=()=>scalar(new T.Vector3()),vec4=()=>scalar(new T.Vector4())
 const u={clock:scalar(0),tideTime:scalar(0),groundTint:vec3(),abyss:scalar(0),submerged:scalar(0),magic:scalar(0),storm:vec4(),squall:vec4(),horizonColor:vec3(),
  resolution:scalar(new T.Vector2()),detail:scalar(0),playerShadow:scalar(0),shadowRange:scalar(0),pcEffects:scalar(0),pcFullEffects:scalar(0),pcDirectFx:scalar(0),pcCarFinish:scalar(0)}
 const finish=garage.stockFinish(31),paint=finish.coat??garage.paints[finish.paint][1],rim=garage.rims[finish.rim][1]
 assert.equal(finish.stripe,false)
 // Use actual mobile live stock hero profile and real factory finish.
 // Older sealed native geometry is separately identified against the
 // exact normal wheel source profile (body/optics are identical).
 const legacyCar=cars.makeCar(paint,'hero',31,{},true),hero=cars.makeCar(paint,'hero',31,Object.assign(Object.create(u),{closeCarDetail:true}),true)
 for(const object of [legacyCar,hero]){object.userData.customize(paint,false,rim,'',0);object.updateMatrixWorld(true)}
 const nodes=car=>{const body=car.children[0].children[0],optic=body.children.find(o=>o.geometry?.attributes.glazing),wheel=car.children.find(o=>o.isInstancedMesh)
  assert(body&&optic&&wheel);return {body,optic,wheel}}
 const {body,optic,wheel}=nodes(hero)
 const posDigest=geo=>hash(Buffer.from(geo.attributes.position.array.buffer,geo.attributes.position.array.byteOffset,geo.attributes.position.array.byteLength))
 const geoInfo=m=>{const g=m.geometry;g.computeBoundingSphere();return {vertices:g.attributes.position.count,indices:g.index?.count??null,positionSHA256:posDigest(g),center:g.boundingSphere.center.toArray(),radius:g.boundingSphere.radius}}
 const geometry={legacy:{},mobileLive:{}}
 for(const [name,m] of Object.entries(nodes(legacyCar)))geometry.legacy[name]=geoInfo(m)
 for(const [name,m] of Object.entries(nodes(hero)))geometry.mobileLive[name]=geoInfo(m)
 assert.deepEqual(geometry.legacy.body,geometry.mobileLive.body);assert.deepEqual(geometry.legacy.optic,geometry.mobileLive.optic)
 assert.notEqual(geometry.legacy.wheel.positionSHA256,geometry.mobileLive.wheel.positionSHA256)
 assert.deepEqual(optic.matrixWorld.elements,new T.Matrix4().elements)
 const skyUpdate=air.makeAtmosphere(scene,u),sky=scene.children[0]
 const afterAir=scene.children.length
 const groundDraw=paving.makeGround(scene,u,false),groundMeshes=scene.children.slice(afterAir)
 assert.equal(groundMeshes.length,8)
 const afterGround=scene.children.length,streetgen=street.makeStreetProps(scene,u,()=>{})
 let step;do{step=streetgen.next()}while(!step.done)
 const streetDraw=step.value,streetObjects=scene.children.slice(afterGround),glow=streetObjects.find(o=>o.isPoints)
 assert(glow);const streetOpaque=streetObjects.filter(o=>o.isInstancedMesh)
 assert.equal(streetOpaque.length,19)
 const afterStreet=scene.children.length,trafficDraw=traffic.makeCityTraffic(scene,u),trafficMeshes=scene.children.slice(afterStreet)
 assert.equal(trafficMeshes.length,3)
 // Same source town hierarchy; relative material allocation order of
 // selected owners is preserved. Unqualified skyline/weather art etc.
 // is not included in this partial scene-order proof.
 const town=new T.Group();town.add(...scene.children);scene.add(town,hero);scene.updateMatrixWorld(true)
 hero.userData.shadow.visible=false
 const label=new Map([[body,'player.body'],[optic,'player.optics'],[wheel,'player.wheels'],[sky,'sky'],[glow,'street.glow']])
 const streetNames=['shelter','phone','fountain','hedge','railing','timber','bench','bin','pot','kiosk','table','board','lamp','urn','cone','bollard','crates','signal','farLamp']
 streetOpaque.forEach((m,i)=>label.set(m,'street.'+streetNames[i]));groundMeshes.forEach((m,i)=>label.set(m,'terrain.'+i))
 trafficMeshes.forEach((m,i)=>label.set(m,['traffic.sedan','traffic.truck','traffic.chips'][i]))
 function mat(m){
  const k=m.material
  return {side:k.side,renderOrder:m.renderOrder,transparent:k.transparent,depthTest:k.depthTest,depthWrite:k.depthWrite,depthFunc:k.depthFunc,colorWrite:k.colorWrite,
   blending:k.blending,blendSrc:k.blendSrc,blendDst:k.blendDst,blendSrcAlpha:k.blendSrcAlpha,blendDstAlpha:k.blendDstAlpha,blendEquation:k.blendEquation,premultipliedAlpha:k.premultipliedAlpha,
   toneMapped:k.toneMapped,fog:k.fog,forceSinglePass:k.forceSinglePass,vertexSHA256:hash(Buffer.from(k.vertexShader??'')),fragmentSHA256:hash(Buffer.from(k.fragmentShader??'')),defines:k.defines??{}}
 }
 const materials=Object.fromEntries([[body,'player.body'],[wheel,'player.wheels'],[optic,'player.optics'],[sky,'sky'],[glow,'street.glow'],
  [streetOpaque[0],'street.opaque'],[trafficMeshes[0],'traffic.moving'],[groundMeshes[0],'terrain.inner'],[groundMeshes[4],'terrain.outer']].map(([m,name])=>[name,mat(m)]))
 assert.equal(materials['player.body'].renderOrder,-2);assert.equal(materials['player.wheels'].renderOrder,-1)
 assert.equal(materials.sky.renderOrder,90);assert.equal(materials.sky.side,T.BackSide);assert.equal(materials.sky.transparent,false);assert.equal(materials.sky.depthWrite,false)
 assert.equal(materials['player.body'].side,T.DoubleSide);assert.equal(materials['player.wheels'].side,T.DoubleSide)
 assert.equal(materials['player.optics'].side,T.FrontSide);assert.equal(materials['player.optics'].blending,T.CustomBlending)
 assert.equal(materials['street.glow'].blending,T.AdditiveBlending);assert.equal(materials['street.glow'].depthWrite,false)
 assert(Object.values(materials).every(m=>m.depthTest&&m.depthFunc===T.LessEqualDepth&&m.colorWrite))
 // Capture actual full geometry initial sphere lazily at first renderer
 // projectObject. Never compute a second center from the drawRange.
 assert.equal(glow.geometry.boundingSphere,null)
 const glowPositionSHA=posDigest(glow.geometry),glowCount=glow.geometry.attributes.position.count
 assert.equal(glowCount,2497);assert.equal(glowPositionSHA,'58bbf9056b922a3e188138455eb7cbade7757d02a5d69770d723fa5e6bc4a1eb')
 const renderList=renderLists.WebGLRenderLists().get(scene,0)
 const camera=new T.PerspectiveCamera(),clip=new T.Matrix4(),frustum=new T.Frustum(),vec=new T.Vector4()
 let glowSphere,actualRows=0,glowThenOptics=0,opticsThenGlow=0,ties=0,minGap=Infinity,glowWindowMin=Infinity,glowWindowMax=0,dirtyGlow=0,firstChangedRecompute=null
 const rows=[]
 for(const [index,trace] of tape.traces.entries()){
  const source=poses.traces[index];assert.equal(source.name,trace.name)
  const g=fresh(trace.start),twin=fresh(trace.start);let tick=0
  u.clock.value=0
  for(const sample of source.rows){
   if(!sample.supported)continue
   while(tick<sample.tick){
    const row=trace.rows[tick++];g.step(1/120,row.command);twin.step(1/120,row.command)
    assert.deepEqual(plain(snapshot(g,tick)),row.expected)
   }
   if(sample.phase==='afterRecover'){
    const action=trace.recoveries[sample.actionIndex]
    assert.deepEqual(plain(performRecover(g,twin,tick,snapshot,recovery)),action)
   }
   assert.equal(g.time,sample.time);assert.equal(g.warps,sample.warp)
   assert(g.player.x===sample.state.x&&g.player.z===sample.state.z)
   camera.position.fromArray(sample.camera.eye)
   camera.matrixWorldInverse.fromArray(sample.camera.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert()
   camera.projectionMatrix.fromArray(sample.camera.glProjection);clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   assert.deepEqual(clip.elements,sample.camera.glClip)
   frustum.setFromProjectionMatrix(clip)
   u.clock.value+=sample.dt;u.tideTime.value=g.time*.31
   u.reach.value=sample.terrain.reach;u.resolution.value.set(sample.width,sample.height)
   skyUpdate(g.player,camera,true)
   streetDraw(g,camera,frustum,true,true,false);groundDraw(g.player,frustum,camera.position);trafficDraw(g,frustum,true,true)
   town.updateMatrixWorld(true)
   hero.userData.drive(sample.pose.rack,sample.pose.frontSpin,g.player.brake,g.player.roll,g.player.pitch,sample.pose.rearSpin)
   hero.matrixWorld.fromArray(sample.pose.matrices[0]);body.matrixWorld.fromArray(sample.pose.matrices[1])
   optic.matrixWorld.copy(body.matrixWorld);wheel.matrixWorld.copy(hero.matrixWorld)
   renderList.init()
   project(renderList,frustum,null,vec,clip,{update:o=>o.geometry},{pushLight(){throw Error('not an admitted source light object')}})(scene,camera,0,true)
   renderList.finish();renderList.sort(null,null)
   const zGlow=renderList.transparent.find(i=>i.object===glow),zOptics=renderList.transparent.find(i=>i.object===optic)
   assert(zGlow&&zOptics,'actual transparent source objects')
   const gs=glow.geometry.boundingSphere
   if(!glowSphere)glowSphere={center:gs.center.toArray(),radius:gs.radius}
   else assert.deepEqual(gs.center.toArray(),glowSphere.center,'original cached glow sort center changed')
   const opticalSphere=optic.geometry.boundingSphere
   const correctG=new T.Vector4().copy(gs.center).applyMatrix4(glow.matrixWorld).applyMatrix4(clip).z,
    correctO=new T.Vector4().copy(opticalSphere.center).applyMatrix4(optic.matrixWorld).applyMatrix4(clip).z
   assert.equal(zGlow.z,correctG);assert.equal(zOptics.z,correctO)
   assert.equal(zGlow.groupOrder,0);assert.equal(zOptics.groupOrder,0);assert.equal(zGlow.renderOrder,0);assert.equal(zOptics.renderOrder,0)
   const actual=renderList.transparent.filter(i=>i.object===glow||i.object===optic).map(i=>label.get(i.object))
   const order=actual[0]==='street.glow'?'glowThenOptics':'opticsThenGlow'
   if(zGlow.z===zOptics.z)ties++
   else {assert.equal(order,zGlow.z>zOptics.z?'glowThenOptics':'opticsThenGlow','actual source transparent sort');if(order==='glowThenOptics')glowThenOptics++;else opticsThenGlow++}
   minGap=Math.min(minGap,Math.abs(zGlow.z-zOptics.z))
   const opaque=renderList.opaque.filter(i=>label.has(i.object)).map(i=>label.get(i.object))
   assert.deepEqual(opaque.slice(0,2),['player.body','player.wheels'],'actual player depth-first opaque order');assert.equal(opaque.at(-1),'sky','actual late opaque sky order')
   assert.equal(renderList.transmissive.length,0)
   const count=glow.geometry.drawRange.count
   glowWindowMin=Math.min(glowWindowMin,count);glowWindowMax=Math.max(glowWindowMax,count)
   // Original StreetState damage really changes y, but Three keeps
   // the original immutable first-render sort sphere. Never recompute
   // it from selected or extinguished point rows.
   if(posDigest(glow.geometry)!==glowPositionSHA){
    dirtyGlow++
    if(!firstChangedRecompute){
     const newBounds=glow.geometry.clone();newBounds.computeBoundingSphere()
     firstChangedRecompute={trace:trace.name,tick,center:newBounds.boundingSphere.center.toArray(),radius:newBounds.boundingSphere.radius}
     assert.notDeepEqual(firstChangedRecompute.center,glowSphere.center)
    }
   }
   rows.push({trace:trace.name,tick,warp:g.warps,phase:sample.phase,actionIndex:sample.actionIndex,
    glowZ:zGlow.z,opticsZ:zOptics.z,order,opaque,
    streetDrawn:streetOpaque.reduce((n,m)=>n+m.count,0),glowDrawRange:count,
    excludedSkyOrOtherTransparent:renderList.transparent.filter(i=>!label.has(i.object)).length,
    sky:{zenith:u.zenith.value.toArray(),haze:u.haze.value.toArray(),accent:u.accent.value.toArray(),twilight:u.twilight.value,submerged:u.submerged.value,abyss:u.abyss.value}})
   actualRows++
  }
 }
 assert.equal(actualRows,3080);assert.equal(glowThenOptics,1814);assert.equal(opticsThenGlow,1266);assert.equal(ties,0)
 assert(glowWindowMin<glowWindowMax)
 assert.deepEqual(glowSphere.center,[-.01300048828125,30.118191719055176,.00048828125])
 const sourceDigests=Object.fromEntries(await Promise.all(['src/city/view.js','src/city/air.js','src/cars.js','src/zxc-glass.js','src/city/street-view.js','src/city/nightlife.js','src/city/glow-window.js','src/world.js','src/lens.js','src/graphics.js','src/city/traffic-view.js','src/city/paving.js'].map(async name=>[name,hash(await readFile(join(temp,name)))])))
 const coverage={actualRows,glowThenOptics,opticsThenGlow,ties,minGap,glowWindowMin,glowWindowMax,dirtyGlow,firstChangedRecompute}
 const out={pin,tree,originalSHA,advancedSHA,sourceDigests,threeSource:{renderer:hash(Buffer.from(renderer)),lists:hash(Buffer.from(listsText)),programs:hash(Buffer.from(programs)),state:hash(Buffer.from(stateSource))},
  stock:{paint,rim,plate:'',kit:0,closeCarDetail:true},geometry,glow:{vertices:glowCount,positionSHA256:glowPositionSHA,...glowSphere},materials,
  color:{sceneTargetType:target.texture.type,sceneWorkingSpace:T.ColorManagement.workingColorSpace,depthBuffer:target.depthBuffer,finalLens:'sRGBTransferOETF(image)',fogNear:1600,fogFar:2000,
   opaqueBlend:'disabled',opticsFactors:['ONE','ONE_MINUS_SRC_ALPHA','ONE','ONE_MINUS_SRC_ALPHA'],glowFactors:['SRC_ALPHA','ONE','ONE','ONE']},
  coverage,rows}
 const bytes=Buffer.from(JSON.stringify(out));await writeFile(resolve(output),bytes,{flag:'wx'})
 console.log('CITY_X33_ORIGINAL_RENDER_LIST_PASS',JSON.stringify({bytes:bytes.length,sha256:hash(bytes),coverage,stock:out.stock}))
} finally{await rm(temp,{recursive:true,force:true})}
