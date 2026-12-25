// Use real distant architecture at fixed chase poses with synthetic *numeric*
// analyser values. No audio, stream, external media, or independent clock.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const base=process.argv.find(s=>s.startsWith('--base='))?.slice(7)
const cache=await mkdtemp(join(tmpdir(),'bassline-far-phase-'))
const oldPath=join(root,'src/__far_phase_baseline.js')
const old=base&&execFileSync('git',['show',base+':src/touge-far.js'],{cwd:root,encoding:'utf8'})
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',optimizeDeps:{include:['three']},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'far-phase-fixture',enforce:'pre',resolveId(id){if(id==='/src/__far_phase_baseline.js')return oldPath},
    load(id){if(id===oldPath)return old},configureServer(s){s.middlewares.use((request,response,next)=>{
      if(request.url!=='/far-phase')return next()
      response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset=utf-8>')
    })}}]})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await page.goto(origin+'/far-phase')
  const result=await page.evaluate(async useBase=>{
    const [T,{makeFarHorizon:makeFarPass,buildFarPass},{mountainSampler,tougeCourse}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-far.js'),import('/src/touge-track.js')])
    const baseline=useBase?await import('/src/__far_phase_baseline.js'):null
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),gl=renderer.getContext()
    const u={musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()},musicBass:{value:0},
      musicPulse:{value:0},musicLevel:{value:0},musicBands:{value:new Float32Array(16)}}
    const scene=new T.Scene(),far=makeFarPass(scene,u),oldScene=new T.Scene(),oldFar=baseline?.makeFarPass(oldScene,u)
    const camera=new T.PerspectiveCamera(54,1,.1,850),basis=new T.Matrix4(),origin=new T.Vector3(),eye=new T.Vector3(),up=new T.Vector3(0,1,0)
    const w=896,h=414;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setClearColor(0x02030a)
    function setup(route,s,look=0,distance=far){
      const course=tougeCourse(1,route),sampler=mountainSampler(route),station=course.station(s),theta=course.heading(s)
      sampler.point(station,0,origin);camera.position.set(0,6.1,10);camera.rotation.set(-.065,look,0,'YXZ')
      const translation=origin.clone().multiplyScalar(-1).applyAxisAngle(up,theta)
      eye.copy(camera.position).applyAxisAngle(up,-theta).add(origin)
      basis.makeRotationY(theta).setPosition(translation)
      distance.update(route,sampler,basis,eye,sampler.point(course.length,0,new T.Vector3()))
    }
    function mode(which,phase){
      u.musicBands.value.fill(0);u.musicEnergy.value.set(0,0,0);u.musicBass.value=u.musicLevel.value=u.musicPulse.value=0
      if(which===0){u.musicEnergy.value.x=.93;u.musicBands.value.fill(.93,0,4);u.musicBass.value=.93}
      if(which===1){u.musicEnergy.value.y=.90;u.musicBands.value.fill(.90,4,10)}
      if(which===2){u.musicEnergy.value.z=.92;u.musicBands.value.fill(.92,10,16)}
      if(which===3){u.musicEnergy.value.set(.93,.90,.92);u.musicBands.value.fill(.92);u.musicBass.value=.93;u.musicPulse.value=.55}
      if(which>=0)u.musicLevel.value=.55
      u.musicPhase.value.set(phase,phase,phase)
    }
    function capture(scene,photo=false){
      renderer.render(scene,camera);const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
      return {a,draws:renderer.info.render.calls,tris:renderer.info.render.triangles,textures:renderer.info.memory.textures,
        png:photo?renderer.domElement.toDataURL('image/png').split(',')[1]:null}
    }
    function diff(a,b){let changed=0,large=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>2)changed++;if(d>90)large++;max=Math.max(max,d)}return {changed,large,max}}
    const rows=[],shots=[]
    for(const [s,look] of [[40,.32],[560,-.35],[1180,.28],[1830,-.28]]){
      setup(16,s,look);let row={s,look,modes:[]}
      mode(-1,0);const quiet=capture(scene,true)
      mode(-1,.68);const quietLater=capture(scene)
      if(diff(quiet.a,quietLater.a).max)throw Error('Inactive phase changed the distant city')
      row.draws=quiet.draws;row.tris=quiet.tris;row.textures=quiet.textures
      shots.push({name:`${s}-quiet`,png:quiet.png})
      for(const band of [0,1,2,3]){
        mode(band,.17);const first=capture(scene,band===3)
        mode(band,.71);const later=capture(scene,band===3)
        row.modes.push({band,intensity:diff(quiet.a,first.a),movement:diff(first.a,later.a),
          invariant:first.draws===quiet.draws&&later.draws===quiet.draws&&later.tris===quiet.tris})
        if(band===3)shots.push({name:`${s}-phase-a`,png:first.png},{name:`${s}-phase-b`,png:later.png})
      }
      mode(-1,0);row.restored=diff(quiet.a,capture(scene).a)
      rows.push(row)
    }
    const oldRoutes=[]
    for(const route of [8,9,10,11,12,13,15]){
      setup(route,800);mode(-1,0);const quiet=capture(scene);mode(3,.51);const active=capture(scene)
      let parity=null
      if(oldFar){
        mode(-1,0);setup(route,800,0,oldFar);const oldShot=capture(oldScene)
        parity=diff(quiet.a,oldShot.a)
        const a=buildFarPass(route,mountainSampler(route)),b=baseline.buildFarPass(route,mountainSampler(route))
        const arrays=g=>[g.index.array,...Object.values(g.attributes).map(v=>v.array)]
        if(arrays(a).some((x,i)=>x.length!==arrays(b)[i].length||x.some((v,j)=>v!==arrays(b)[i][j])))throw Error('Changed old geometry '+route)
        a.dispose();b.dispose()
      }
      oldRoutes.push({route,reactive:diff(quiet.a,active.a),parity})
    }
    const error=gl.getError();far.release();oldFar?.release();renderer.dispose();return {rows,oldRoutes,error,shots}
  },!!base)
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  if(photos)for(const {name,png} of result.shots)await writeFile(join(photos,name+'.png'),Buffer.from(png,'base64'))
  for(const row of result.rows){
    console.log(JSON.stringify(row));assert.equal(row.draws,1);assert(row.tris<=1000&&row.tris>500);assert.equal(row.textures,0)
    assert.equal(row.restored.max,0);assert(row.modes.every(m=>m.invariant&&m.movement.large<896*414*.08))
  }
  // Every visible parked angle has independent motion from all three bands.
  for(const band of [0,1,2])assert(result.rows.every(r=>r.modes[band].movement.changed>25),`Band ${band} does not animate every parked district`)
  assert(result.rows.every(r=>r.modes[3].movement.changed>100))
  for(const row of result.oldRoutes){assert.equal(row.reactive.max,0);if(base)assert.equal(row.parity.max,0);console.log(JSON.stringify(row))}
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
