import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'cube'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'cube')
  const result=await page.evaluate(async()=>{
    const [T,{makePcEnvironmentReflection,pcReflectionBudget:B},{TileWriter,facadeMaterial}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-environment-reflection.js'),import('/src/city/blocks-view.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),world=new T.Scene(),hero=new T.Group(),rider=new T.Group(),view=new T.PerspectiveCamera(54,1,.1,80),probe=makePcEnvironmentReflection(r)
    hero.position.y=-.75;world.add(hero,rider);world.updateMatrixWorld(true)
    const box=(x,y,z,hex,parent=world)=>{const mesh=new T.Mesh(new T.BoxGeometry(1.7,1.7,1.7),new T.MeshBasicMaterial({color:hex}));mesh.position.set(x,y,z);parent.add(mesh);return mesh}
    const red=box(5,0,0,0xff0000),blue=box(-5,0,0,0x0000ff),yellow=box(0,0,5,0xffff00),magenta=box(0,0,-5,0xff00ff),green=box(0,5,0,0x00ff00),cyan=box(0,-5,0,0x00ffff)
    const hiddenHero=box(1,.75,0,0xffffff,hero),hiddenRider=box(-1,0,0,0xffffff,rider),transparent=box(0,0,1,0xffffff);transparent.material.transparent=true
    let callbacks=0;red.onBeforeRender=()=>{callbacks++;throw Error('capture must not call source callbacks')}
    const sources=[red,blue,yellow,magenta,green,cyan,hiddenHero,hiddenRider,transparent],exclude=[rider]
    const dst=new T.WebGLRenderTarget(32,32),samplerTarget=new T.WebGLRenderTarget(1,1),quadScene=new T.Scene(),quadCamera=new T.OrthographicCamera(-1,1,1,-1,.1,2)
    quadCamera.position.z=1
    const quadMat=new T.ShaderMaterial({uniforms:{env:{value:null},dir:{value:new T.Vector3()},lod:{value:0}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform samplerCube env;uniform vec3 dir;uniform float lod;void main(){gl_FragColor=textureLod(env,normalize(dir),lod);}'})
    quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),quadMat))
    const sample=(tex,dir,lod=0)=>{quadMat.uniforms.env.value=tex;quadMat.uniforms.dir.value.fromArray(dir);quadMat.uniforms.lod.value=lod;r.setRenderTarget(samplerTarget);r.render(quadScene,quadCamera);const out=new Uint8Array(4);r.readRenderTargetPixels(samplerTarget,0,0,1,1,out);return Array.from(out)}
    const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],frames=[],state=[]
    const draw=(time,options={})=>{
      r.setRenderTarget(dst);r.setViewport(1,2,23,25);r.setScissor(3,4,17,19);r.setScissorTest(true);r.autoClear=false;r.setClearColor(0x123456,.35)
      const target=r.getRenderTarget(),vp=r.getCurrentViewport(new T.Vector4()).toArray(),sc=Array.from(gl.getParameter(gl.SCISSOR_BOX)),camera=view.matrixWorld.clone(),color=r.getClearColor(new T.Color()).getHex()
      const ok=probe.draw(true,world,view,hero,{sources,exclude,time,epoch:0,...options})
      state.push(r.getRenderTarget()===target&&r.getCurrentViewport(new T.Vector4()).toArray().every((v,i)=>v===vp[i])&&Array.from(gl.getParameter(gl.SCISSOR_BOX)).every((v,i)=>v===sc[i])&&gl.isEnabled(gl.SCISSOR_TEST)&&!r.autoClear&&r.getClearColor(new T.Color()).getHex()===color&&r.getClearAlpha()===.35&&view.matrixWorld.equals(camera))
      const s=probe.report();frames.push({ok,faces:s.faces,ready:s.ready,draws:s.faceDraws});return s
    }
    const before=r.info.memory.textures
    for(let i=0;i<6;i++){
      draw(i*.04)
      if(i===2)red.material.color.setHex(0x00ff00) // after snapshot but before all faces complete
      if(i<5&&probe.uniforms.pcEnvironmentReady.value)throw Error('partial cube published')
    }
    const first=probe.uniforms.pcEnvironmentMap.value,firstStats=probe.report(),orientation=axes.map(dir=>sample(first,dir)),empty=sample(first,[1,1,1]),mip=sample(first,[1,0,0],6)
    let lastCubeUntouched=true
    for(let i=0;i<6;i++){
      draw(.60+i*.04)
      if(i<5){lastCubeUntouched&&=probe.uniforms.pcEnvironmentMap.value===first;lastCubeUntouched&&=sample(first,axes[0])[0]>100}
    }
    const second=probe.uniforms.pcEnvironmentMap.value,updated=sample(second,axes[0]),secondStats=probe.report()
    draw(.82) // faster than cadence: no extra face
    const cadence=probe.report()
    // Real City packed static facade with resident GLBuffer plus an excluded
    // animated face and water curtain. Capture red authored side only.
    const writer=new TileWriter();writer.box(5,-1,0,2,2,2,0xff0000,1);writer.box(-5,-1,0,2,2,2,0xffffff,160);writer.box(0,-1,5,2,2,2,0xffffff,9)
    const cpu=writer.finish();cpu.computeBoundingBox();const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,16,gl.STATIC_DRAW)
    const resident=new T.BufferGeometry();resident.setAttribute('position',new T.GLBufferAttribute(buffer,gl.FLOAT,3,4,1))
    const cityMesh=new T.Mesh(resident,facadeMaterial({reach:{value:250}},true));cityMesh.userData.window={};cityMesh.userData.source=cpu;world.add(cityMesh);cityMesh.updateMatrixWorld(true)
    let sourceDisposed=0;cpu.addEventListener('dispose',()=>sourceDisposed++);resident.addEventListener('dispose',()=>sourceDisposed++)
    const treeGeo=new T.BoxGeometry(1.7,1.7,1.7),treeColor=new Float32Array(treeGeo.attributes.position.count*3)
    for(let i=1;i<treeColor.length;i+=3)treeColor[i]=1;treeGeo.setAttribute('color',new T.BufferAttribute(treeColor,3))
    const treeMat=new T.ShaderMaterial({uniforms:{reach:{value:100}},vertexShader:'varying vec3 v;void main(){v=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}',fragmentShader:'uniform float reach;varying vec3 v;bool dissolve(float d,float a,float b){return d>b;}void main(){float d=distance(v,cameraPosition);if(dissolve(d,.37*reach,.61*reach))discard;gl_FragColor=vec4(0.,1.,0.,1.);}'})
    const tree=new T.InstancedMesh(treeGeo,treeMat,2);tree.setMatrixAt(0,new T.Matrix4().makeTranslation(0,5,0));tree.setMatrixAt(1,new T.Matrix4().makeTranslation(0,-45,0));world.add(tree)
    for(let i=0;i<6;i++)draw(1.3+i*.04,{sources:[cityMesh,tree],epoch:1})
    const cityCube=probe.uniforms.pcEnvironmentMap.value,city={stats:probe.report(),wall:sample(cityCube,[1,0,0]),dynamic:sample(cityCube,[-1,0,0]),water:sample(cityCube,[0,0,1]),tree:sample(cityCube,[0,1,0]),fadedTree:sample(cityCube,[0,-1,0])}
    hero.position.x=30;draw(1.6,{sources:[cityMesh],epoch:1});const stale=probe.report(),staleReady=probe.uniforms.pcEnvironmentReady.value
    const emptyResult=draw(1.7,{sources:[],epoch:1});const emptyReady=probe.uniforms.pcEnvironmentReady.value,emptyMap=probe.uniforms.pcEnvironmentMap.value===null
    // Throw during a face render: restoration is mandatory and incomplete
    // storage must never become published. The following frame is throttled.
    hero.position.x=0;const actualRender=r.render;r.render=()=>{throw Error('injected')};const failed=draw(2,{epoch:2});r.render=actualRender
    const afterFailure=draw(2.01,{epoch:2})
    // Oversized snapshot pressure: an entire candidate is admitted or
    // rejected. It must not extend allocated vertices or trigger more faces.
    const crowded=[];for(let i=0;i<16;i++){const m=new T.Mesh(new T.BoxGeometry(1,1,1,20,20,20),new T.MeshBasicMaterial({color:0xffffff}));m.position.set(3+i*.25,0,-3);world.add(m);crowded.push(m)}
    const pressure=draw(3,{sources:crowded,epoch:3}),pressureFace=probe.report().faceDraws
    const sourceBufferAlive=gl.isBuffer(buffer);probe.dispose();gl.deleteBuffer(buffer)
    // A moving road frame is not a stationary hero: preserve direction
    // through a 90 degree rebase, then invalidate a 20m station jump.
    const rebase=new T.Group();world.add(rebase)
    const passBody=new T.Mesh(new T.BoxGeometry(2,2,2),new T.MeshBasicMaterial({vertexColors:true}))
    const colors=new Float32Array(passBody.geometry.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)colors[i]=1
    passBody.geometry.setAttribute('color',new T.BufferAttribute(colors,3));passBody.position.x=5;rebase.add(passBody)
    const frame={key:rebase,route:8,yaw:0,matrix:rebase.matrix}
    const untouched=passBody.matrixWorld.clone()
    passBody.updateMatrix()
    const passMatrix=new T.Matrix4().multiplyMatrices(rebase.matrix,passBody.matrix)
    const passOptions={sources:[],passSources:[{mesh:passBody,reach:100,matrix:passMatrix}],frame,epoch:4}
    for(let i=0;i<6;i++)draw(4+i*.04,passOptions)
    const stableCube=probe.uniforms.pcEnvironmentMap.value,stable=sample(stableCube,[1,0,0]),passStats=probe.report()
    rebase.rotation.y=Math.PI/2;rebase.updateMatrix();frame.yaw=rebase.rotation.y;passMatrix.multiplyMatrices(rebase.matrix,passBody.matrix)
    draw(4.23,passOptions)
    const rotation=probe.uniforms.pcEnvironmentRotation.value.toArray()
    const corrected=new T.Vector3(0,0,-1).applyAxisAngle(new T.Vector3(0,1,0),Math.atan2(rotation[1],rotation[0]))
    const rotated=sample(stableCube,corrected.toArray()),wrong=sample(stableCube,[0,0,-1])
    const rotationReady=probe.uniforms.pcEnvironmentMap.value===stableCube
    rebase.position.x=20;rebase.updateMatrix();passMatrix.multiplyMatrices(rebase.matrix,passBody.matrix)
    draw(4.24,passOptions)
    const moved=probe.report(),movedReady=probe.uniforms.pcEnvironmentReady.value
    // A changed route or provider must never publish an old capture.
    frame.route=9;draw(4.28,{...passOptions,passSources:[]})
    const routeReady=probe.uniforms.pcEnvironmentReady.value,matrixUntouched=passBody.matrixWorld.equals(untouched)
    probe.dispose()
    const after=r.info.memory.textures,off=probe.report(),sourceVisible=[...sources,cityMesh].every(x=>x.visible)
    return {orientation,empty,mip,updated,firstStats,secondStats,cadence,lastCubeUntouched,different:second!==first,state,frames,city,stale,staleReady,emptyResult,emptyReady,emptyMap,failed,afterFailure,pressure,pressureFace,before,after,off,sourceVisible,sourceBufferAlive,sourceDisposed,callbacks,stable,passStats,rotation,rotated,wrong,rotationReady,moved,movedReady,routeReady,matrixUntouched,B,glError:gl.getError()}
  })
  console.log(JSON.stringify(result),errors);assert.deepEqual(errors,[])
  const strong=(v,i)=>v[i]>100&&v[3]===255,weak=(v,i)=>v[i]<30
  assert(strong(result.orientation[0],0)&&weak(result.orientation[0],1)&&weak(result.orientation[0],2));assert(strong(result.orientation[1],2)&&weak(result.orientation[1],0))
  assert(strong(result.orientation[2],1)&&weak(result.orientation[2],0));assert(strong(result.orientation[3],1)&&strong(result.orientation[3],2)&&weak(result.orientation[3],0))
  assert(strong(result.orientation[4],0)&&strong(result.orientation[4],1)&&weak(result.orientation[4],2));assert(strong(result.orientation[5],0)&&strong(result.orientation[5],2)&&weak(result.orientation[5],1))
  assert.equal(result.empty[3],0);assert(result.mip[3]>0&&result.mip[3]<255);assert(result.updated[1]>100&&result.updated[0]<30)
  assert(result.lastCubeUntouched&&result.different);assert.equal(result.firstStats.faceDraws,6);assert.equal(result.secondStats.faceDraws,12);assert.equal(result.cadence.faceDraws,12)
  assert(result.state.every(Boolean));assert.equal(result.callbacks,0);assert.equal(result.city.stats.snapshotSources,2);assert.equal(result.city.stats.treeInstances,1);assert(strong(result.city.tree,1));assert.equal(result.city.fadedTree[3],0);assert(strong(result.city.wall,0));assert.equal(result.city.dynamic[3],0);assert.equal(result.city.water[3],0)
  assert.equal(result.staleReady,0);assert.equal(result.emptyReady,0);assert(result.emptyMap&&!result.emptyResult.ok);assert.equal(result.failed.failures,1);assert.equal(result.afterFailure.faceDraws,0)
  assert.equal(result.pressureFace,1);assert(result.pressure.snapshotTriangles>0&&result.pressure.snapshotTriangles<=result.B.triangles&&result.pressure.sourceTriangles<=result.B.sourceTriangles&&result.pressure.snapshotSources<=result.B.sources);assert(result.sourceVisible&&result.sourceBufferAlive);assert.equal(result.sourceDisposed,0);assert.equal(result.off.ready,false);assert.equal(result.glError,0)
  assert(result.after<=result.before+2)
  assert(strong(result.stable,0)&&strong(result.rotated,0));assert.equal(result.wrong[3],0)
  assert.equal(result.passStats.passSources,1);assert(result.rotationReady)
  assert(Math.abs(result.rotation[0])<1e-8&&Math.abs(result.rotation[1]+1)<1e-8)
  assert.equal(result.movedReady,0);assert.equal(result.routeReady,0);assert(result.matrixUntouched)
}finally{await browser?.close();await server.close()}
