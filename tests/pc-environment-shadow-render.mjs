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
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'environment-shadow'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'environment-shadow')
  const result=await page.evaluate(async()=>{
    const [T,{makePcShadows,pcShadowGLSL,pcEnvironmentShadowBudget:B},{TileWriter,facadeMaterial}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-shadows.js'),import('/src/city/blocks-view.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(384,384),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,80)
    camera.position.set(0,8,8);camera.lookAt(0,0,-18);camera.updateMatrixWorld(true)
    const casterRoot=new T.Group(),shadow=makePcShadows(r),u={reach:{value:200}},inner=facadeMaterial(u,true),outer=facadeMaterial(u,false),sun=new T.Vector3(.6,1,0).normalize()
    const tiles=[];let sourceDisposals=0
    const tile=(x,z,m=inner)=>{
      const writer=new TileWriter();writer.box(x,0,z,2,4,2,0x434456,1)
      // A dynamic transformed gate and a water curtain would falsely shadow
      // separate witness sites if they leaked into the static depth pass.
      writer.box(x+5,0,z,2,4,2,0xffffff,160);writer.box(x-5,0,z,2,4,2,0x0011ff,9)
      const cpu=writer.finish();cpu.computeBoundingBox();cpu.addEventListener('dispose',()=>sourceDisposals++)
      const resident=new T.BufferGeometry(),buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,16,gl.STATIC_DRAW)
      resident.setAttribute('position',new T.GLBufferAttribute(buffer,gl.FLOAT,3,4,1));resident.addEventListener('dispose',()=>sourceDisposals++)
      const mesh=new T.Mesh(resident,m);mesh.userData.window={};mesh.userData.source=cpu;casterRoot.add(mesh);mesh.updateMatrixWorld(true);tiles.push({mesh,cpu,buffer});return mesh
    }
    const a=tile(0,-4),b=tile(0,-30),offscreen=tile(400,-4)
    // The known City forest shader transforms each authored tree by its
    // own world matrix. Compact selected rows rather than whole batches.
    const treeGeo=new T.BoxGeometry(1.8,4,1.8),treeMat=new T.ShaderMaterial({uniforms:{reach:u.reach},vertexShader:'varying vec3 v;void main(){v=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}',fragmentShader:'uniform float reach;varying vec3 v;bool dissolve(float d,float a,float b){return d>b;}void main(){float d=distance(v,cameraPosition);if(dissolve(d,.37*reach,.61*reach))discard;gl_FragColor=vec4(0.,1.,0.,1.);}'})
    const tree=new T.InstancedMesh(treeGeo,treeMat,16);tree.count=2;tree.setMatrixAt(0,new T.Matrix4().makeTranslation(3,2,-12));tree.setMatrixAt(1,new T.Matrix4().makeTranslation(300,2,-12));tree.instanceMatrix.needsUpdate=true;casterRoot.add(tree)
    const plane=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:shadow.uniforms,
      vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 world;'+pcShadowGLSL+'void main(){gl_FragColor=vec4(vec3(pcShadow(world)),1.);}'}))
    plane.position.z=-25;scene.add(plane)
    const sample=(x,z)=>{const a=new Uint8Array(4),p=new T.Vector3(x,0,z).project(camera);r.readRenderTargetPixels(target,Math.floor((p.x+1)*192),Math.floor((p.y+1)*192),1,1,a);return a[0]}
    function draw(){r.setRenderTarget(target);r.render(scene,camera);return {near:sample(-1.3,-4),far:sample(-1.3,-30),tree:sample(1.7,-12),dynamic:sample(3.7,-4),water:sample(-6.3,-4)}}
    const before=draw(),beforeTextures=r.info.memory.textures
    r.info.autoReset=false;r.info.reset();const on=shadow.draw(true,camera,[],sun,[a,b,tree,offscreen]),stats=shadow.report(),counters={calls:r.info.render.calls,triangles:r.info.render.triangles},enabled=draw()
    // Current lease is deliberately replaced; no source CPU/GL owner is
    // disposed by the environment cache or optional depth pass.
    a.geometry=new T.BufferGeometry();a.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3))
    r.info.reset();shadow.draw(true,camera,[],sun,[a,b,tree,offscreen]);const reused=shadow.report(),still=draw()
    // Outside-facade fragments farther than the guaranteed fully opaque
    // radius are deliberately absent. A tree with fade or transparency
    // cannot silently cast a full-strength shadow.
    a.material=b.material=outer;u.reach.value=8
    const rejected=shadow.draw(true,camera,[],sun,[a,b,tree]),faded=draw(),fadedStats=shadow.report();u.reach.value=200
    const extras=Array.from({length:12},(_,i)=>tile(-6+1.1*(i%4),-6-3*Math.floor(i/4)))
    tree.count=16;for(let i=0;i<16;i++)tree.setMatrixAt(i,new T.Matrix4().makeTranslation(-5+.7*i,2,-10));tree.instanceMatrix.needsUpdate=true
    const bounds=[];for(let j=0;j<6;j++){shadow.draw(true,camera,[],sun,[...extras,tree]);bounds.push(shadow.report())}
    // More empty structural candidates than the positive LRU capacity
    // must not occupy all 8 slots and starve the next real wall forever.
    shadow.draw(true,camera,[],sun,[])
    const empty=[]
    for(let i=0;i<10;i++){
      const writer=new TileWriter();writer.quad([-2+i*.05,0,-2],[2+i*.05,0,-2],[2+i*.05,0,2],[-2+i*.05,0,2],0x445566,0)
      const geometry=writer.finish();geometry.computeBoundingBox()
      const m=new T.Mesh(geometry,inner);m.userData.window={};casterRoot.add(m);m.updateMatrixWorld(true);empty.push(m)
    }
    const cold=[];for(let i=0;i<7;i++){shadow.draw(true,camera,[],sun,[...empty,b]);cold.push(shadow.report())}
    const restoredTarget=r.getRenderTarget()===target
    shadow.draw(false,camera,[],sun,[a,b,tree]);const after=draw(),afterTextures=r.info.memory.textures,remaining=shadow.report()
    const sourceBuffers=tiles.every(t=>gl.isBuffer(t.buffer));for(const t of tiles)gl.deleteBuffer(t.buffer)
    return {before,on,stats,counters,enabled,reused,still,rejected,faded,fadedStats,bounds,cold,restoredTarget,after,beforeTextures,afterTextures,remaining,sourceBuffers,sourceDisposals,B,glError:gl.getError()}
  })
  console.log(JSON.stringify(result),errors);assert.deepEqual(errors,[])
  const {before,enabled,stats,counters,B}=result
  assert(result.on&&result.stats.tiles===2&&stats.treeInstances===1);assert(enabled.near<160&&enabled.far<185&&enabled.tree<160)
  assert.equal(enabled.dynamic,before.dynamic);assert.equal(enabled.water,before.water)
  assert.equal(counters.calls,stats.nearDraws+stats.farDraws);assert.equal(counters.triangles,stats.nearTriangles+stats.farTriangles)
  assert.equal(result.reused.built,0);assert.deepEqual(result.still,enabled);assert.equal(result.sourceDisposals,0);assert(result.sourceBuffers)
  assert.equal(result.rejected,false);assert.deepEqual(result.faded,before);assert.equal(result.fadedStats.draws,0)
  for(const s of result.bounds){assert(s.draws<=B.draws&&s.triangles<=B.triangles&&s.nearTriangles<=B.triangles&&s.farTriangles<=B.triangles&&s.built<=B.builds&&s.sourceTriangles<=B.sourceTriangles&&s.treeInstances<=B.treeInstances&&s.cacheBytes<=B.cacheTiles*B.tileCapacity*36)}
  assert(result.bounds.some(s=>s.tiles>=4&&s.treeInstances===B.treeInstances));assert(result.cold.at(-1).tiles===1&&result.cold.at(-1).built===0);assert(result.restoredTarget);assert.deepEqual(result.before,result.after);assert.equal(result.beforeTextures,result.afterTextures);assert.equal(result.remaining.draws,0);assert.equal(result.glError,0)
}finally{await browser?.close();await server.close()}
