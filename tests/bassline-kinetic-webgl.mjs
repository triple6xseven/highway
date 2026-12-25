// Actual WebGL geometry and local production terrain; fixed camera, no
// vehicle movement, no audio stream/user data. Numeric spectral fixtures
// isolate phase displacement from color changes (including the quiet state).
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const cache=await mkdtemp(join(tmpdir(),'bassline-kinetic-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/kinetic-proof',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8>')
})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/kinetic-proof')
  const result=await page.evaluate(async()=>{
    const [T,{makeTouge},{asphalt},{mountainSampler,tougeCourse},{makeBasslineKinetic}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-scenery.js'),import('/src/asphalt.js'),import('/src/touge-track.js'),import('/src/course-design/bassline-kinetic.js')])
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:false}),scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.1,850)
    renderer.setClearColor(0x000000)
    const noise=asphalt(),u={clock:{value:0},rough:{value:noise},valleyRange:{value:335},resolution:{value:new T.Vector2()},
      musicBands:{value:new Float32Array(16)},musicPulse:{value:0},musicBass:{value:0},musicLevel:{value:0},musicActive:{value:0},
      musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()}}
    const stream=makeTouge(scene,u,null,16),sampler=mountainSampler(16),course=tougeCourse(1,16),gl=renderer.getContext(),rows=[],shots=[]
    let direct=null
    const clear=()=>{u.musicBands.value.fill(0);u.musicPulse.value=u.musicBass.value=u.musicLevel.value=u.musicActive.value=0;u.musicEnergy.value.setScalar(0);u.musicPhase.value.setScalar(0)}
    const phase=(x,y,z)=>u.musicPhase.value.set(x,y,z)
    const sound=()=>{u.musicActive.value=1;u.musicBands.value.fill(.68);u.musicEnergy.value.set(.82,.74,.91);u.musicLevel.value=.48;u.musicBass.value=.8;u.musicPulse.value=.5}
    const diff=(a,b)=>{
      let changed=0,shape=0,visibleA=0,visibleB=0,maxDelta=0
      for(let i=0;i<a.rgba.length;i+=4){
        const d=Math.max(Math.abs(a.rgba[i]-b.rgba[i]),Math.abs(a.rgba[i+1]-b.rgba[i+1]),Math.abs(a.rgba[i+2]-b.rgba[i+2]))
        changed+=d>2;maxDelta=Math.max(maxDelta,d)
        const occupiedA=Math.max(a.rgba[i],a.rgba[i+1],a.rgba[i+2])>2,occupiedB=Math.max(b.rgba[i],b.rgba[i+1],b.rgba[i+2])>2
        visibleA+=occupiedA;visibleB+=occupiedB;shape+=(occupiedA!==occupiedB)
      }
      return {changed,shape,visibleA,visibleB,maxDelta}
    }
    for(const [w,h,s,x,reverse] of [[896,504,20,0,false],[896,504,240,0,false],[896,504,820,-2,false],[896,504,1516,0,true],[414,896,520,0,false]]){
      clear();renderer.setSize(w,h,false);u.resolution.value.set(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
      camera.position.set(x,5.1,10);camera.lookAt(x,3.8,-90)
      const c=reverse?tougeCourse(-1,16):course
      // Render a parked camera from the actual route frame. All motion is
      // independently driven by the shared musical energy/phase uniforms.
      for(let i=0;i<5;i++){stream(camera,c,s);renderer.render(scene,camera)}
      const meter=scene.getObjectByName('Bassline Spectrum Architecture')
      if(!meter)throw Error('Missing production metre and route transform')
      // Before integration, compose using exactly the metre's sampler and
      // frame. On the integrated branch the production layer owns itself.
      let mesh=scene.getObjectByName('Bassline Kinetic Sculptures')
      if(!mesh||direct){
        direct??=makeBasslineKinetic(scene,u)
        direct.update(sampler,course.halfWidth,meter.matrix,meter.material.uniforms.observer.value,meter.material.uniforms.lap.value)
        mesh=scene.getObjectByName('Bassline Kinetic Sculptures')
      }
      const list=[mesh.geometry.index,...Object.values(mesh.geometry.attributes)],versions=list.map(a=>a.version),calls=()=>renderer.info.render.calls
      const snap=(name,shot=false)=>{
        renderer.render(scene,camera);const rgba=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        if(shot)shots.push({name:`${s}-${w}-${name}`,png:renderer.domElement.toDataURL('image/png').split(',')[1]})
        return {rgba,calls:calls(),tris:renderer.info.render.triangles,textures:renderer.info.memory.textures}
      }
      const quiet=snap('quiet',true)
      sound();phase(.16,.29,.45);const loud=snap('loud',true)
      mesh.visible=false;clear();const absent=snap('without',true);mesh.visible=true
      // Only the sculpture layer remains visible over black. Keep spectrum,
      // energy, pulse, brightness, and camera identical while changing phase.
      // Any changed silhouette is physical displacement, not a lit-up meter.
      const others=scene.children.filter(n=>n!==mesh),visibility=others.map(n=>n.visible)
      others.forEach(n=>n.visible=false);sound();phase(.06,.08,.10)
      const a=snap('shape-a',true);phase(.31,.44,.61);const b=snap('shape-b',true)
      phase(.06,.08,.10);u.musicPulse.value=0;const p0=snap('pulse0');u.musicPulse.value=1;const p1=snap('pulse1')
      clear();const idle=snap('idle');sound();phase(.71,.8,.24);u.musicActive.value=0;const inactive=snap('inactive')
      const stale=diff(idle,inactive)
      others.forEach((n,i)=>n.visible=visibility[i]);clear();const restored=snap('restored')
      if(list.some((attr,i)=>attr.version!==versions[i]))throw Error('Animation uploaded new geometry')
      rows.push({s,w,h,reverse,visible:diff(quiet,absent),fullMotion:diff(quiet,loud),geometryMotion:diff(a,b),pulse:diff(p0,p1),stale,restored:diff(quiet,restored),
        calls:[quiet.calls,loud.calls,absent.calls,a.calls,b.calls],tris:[quiet.tris,absent.tris,a.tris],textures:[quiet.textures,loud.textures]})
    }
    const gpuError=gl.getError(),lost=gl.isContextLost(),previous=scene.getObjectByName('Bassline Kinetic Sculptures')
    let retired=0;previous.geometry.addEventListener('dispose',()=>retired++)
    if(direct)direct.release()
    else{stream(camera,tougeCourse(1,15),20);renderer.render(scene,camera)}
    const release=!scene.getObjectByName('Bassline Kinetic Sculptures')&&retired===1
    stream.release();renderer.dispose();noise.dispose()
    return {rows,shots,gpuError,lost,release,direct:!!direct}
  })
  assert.deepEqual(errors,[]);assert.equal(result.gpuError,0);assert.equal(result.lost,false);assert.equal(result.release,true)
  for(const row of result.rows){
    console.log(JSON.stringify(row));assert(row.visible.changed>100,'parked quiet sculpture silhouettes are visible')
    assert(row.geometryMotion.shape>30,'phase genuinely displaced geometry at fixed same brightness')
    assert(row.pulse.shape>10,'transient expanded the physical silhouette')
    assert.equal(row.stale.maxDelta,0,'mute blocks stale bands and phase')
    assert.equal(row.restored.maxDelta,0,'quiet frame restores exactly')
    assert.equal(row.calls[0],row.calls[1]);assert.equal(row.calls[0]-row.calls[2],1)
    assert.equal(row.calls[3],1);assert.equal(row.calls[4],1)
    assert.equal(row.tris[0]-row.tris[1],row.tris[2]);assert(row.tris[2]<=5000)
    assert.equal(row.textures[0],row.textures[1])
  }
  console.log(`Kinetic actual WebGL passed; ${result.direct?'direct composition using production route frame':'integrated route layer'}`)
  if(photos)for(const {name,png} of result.shots)await writeFile(join(photos,name+'.png'),Buffer.from(png,'base64'))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
