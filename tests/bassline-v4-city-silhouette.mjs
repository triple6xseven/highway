// Occupancy is measured from the WebGL framebuffer's alpha channel with no
// sky or road: changing a window colour cannot pass this silhouette test.
// --base=<v3 commit> also verifies that the predecessor did not move at rest.
import assert from 'node:assert/strict'
import {mkdtemp,rm,realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'resonant-city-'))
const ref=process.argv.find(x=>x.startsWith('--base='))?.slice(7)
const previous=ref&&execFileSync('git',['show',ref+':src/touge-far.js'],{cwd:root,encoding:'utf8'})
const oldURL='/src/__old-far-silhouette.js',oldPath=join(root,oldURL)
const server=await createServer({root,configFile:false,cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}},
  plugins:[{name:'previous-resonator-city',enforce:'pre',resolveId(id){if(id===oldURL&&previous)return oldPath},load(id){if(id===oldPath)return previous}}]})
server.middlewares.use('/probe',(_,r)=>{r.setHeader('content-type','text/html');r.end('<!doctype html><meta charset=utf-8>')})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await page.goto(origin+'/probe')
  const rows=await page.evaluate(async ref=>{
    const [T,{makeFarHorizon:makeFarPass},{mountainSampler,tougeCourse}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/touge-far.js'),import('/src/touge-track.js')])
    const baseline=ref?(await import('/src/__old-far-silhouette.js')).makeFarPass:null
    const render=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true}),gl=render.getContext()
    const W=736,H=384;render.setSize(W,H,false);render.setClearColor(0,0)
    const cam=new T.PerspectiveCamera(54,W/H,.1,850),basis=new T.Matrix4(),Y=new T.Vector3(0,1,0),P=new T.Vector3()
    const u={musicAccent:{value:new T.Vector3()},musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()},musicBands:{value:new Float32Array(16)},musicBass:{value:0},musicPulse:{value:0},musicLevel:{value:0}}
    const sampler=mountainSampler(16),lap=sampler.point(2400,0,new T.Vector3())
    const scene=new T.Scene(),city=makeFarPass(scene,u),legacy=new T.Scene(),old=baseline&&baseline(legacy,u)
    const poses=[[40,.32,1],[560,-.35,1],[1180,.28,1],[1830,-.28,1],[290,.32,-1],[2398,0,1],[2,0,1]]
    const set=(scene,s,look,dir)=>{
      const course=tougeCourse(dir,16),t=course.station(s),theta=course.heading(s)
      sampler.point(t,0,P);cam.position.set(0,6.1,10);cam.rotation.set(-.065,look,0,'YXZ')
      const shift=P.clone().multiplyScalar(-1).applyAxisAngle(Y,theta)
      const eye=cam.position.clone().applyAxisAngle(Y,-theta).add(P)
      basis.makeRotationY(theta).setPosition(shift);scene.update(16,sampler,basis,eye,lap)
    }
    const pixels=new Uint8Array(W*H*4)
    function shot(scene,band,phase,accent=-1){
      u.musicAccent.value.set(+(accent===0),+(accent===1),+(accent===2))
      u.musicEnergy.value.set(+(band===0),+(band===1),+(band===2))
      u.musicBands.value.fill(0);if(band>=0)u.musicBands.value.fill(1,[0,4,10][band],[4,10,16][band])
      u.musicBass.value=+(band===0);u.musicPulse.value=0;u.musicLevel.value=band<0?0:.65
      u.musicPhase.value.set(phase,phase,phase)
      render.render(scene,cam)
      if(render.info.render.calls!==1||render.info.render.triangles>1000||render.info.memory.textures!==0)throw Error('far render budget')
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const mask=new Uint8Array(W*H)
      for(let j=0;j<mask.length;j++)mask[j]=+(pixels[4*j+3]>64)
      return mask
    }
    const diff=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
    const rows=[]
    for(const [s,look,dir] of poses){
      set(city,s,look,dir);if(old)set(old,s,look,dir)
      const quiet=shot(scene,-1,0),versions=Object.values(scene.children[0].geometry.attributes).map(a=>a.version)
      const motion=[],before=[],attacks=[]
      for(let b=0;b<3;b++){
        const a=shot(scene,b,.095),c=shot(scene,b,.545)
        motion.push({shape:diff(quiet,a),travel:diff(a,c)})
        attacks.push(diff(quiet,shot(scene,-1,0,b)))
        if(old){const a=shot(legacy,b,.095),c=shot(legacy,b,.545);before.push(diff(a,c))}
      }
      const restored=diff(quiet,shot(scene,-1,.87)),stillStatic=Object.values(scene.children[0].geometry.attributes).every((a,i)=>a.version===versions[i])
      rows.push({s,dir,motion,before,attacks,restored,stillStatic})
    }
    const glError=gl.getError();city.release();old?.release();render.dispose()
    if(glError)throw Error('GL '+glError)
    return rows
  },!!previous)
  assert.deepEqual(errors,[])
  for(const band of [0,1,2]){
    // Framing can hide a roof entirely: require independent silhouette
    // motion across approaches, not a particular district on every frame.
    assert(rows.filter(r=>r.attacks[band]>8).length>=3,'missing measured transient shape '+band)
    assert(rows.filter(r=>r.motion[band].travel>18).length>=3,'missing silhouette motion in band '+band)
    assert(rows.filter(r=>r.motion[band].shape>18).length>=3,'silhouette only responds to time '+band)
  }
  for(const row of rows){assert.equal(row.restored,0);assert(row.stillStatic);assert(row.before.every(x=>x===0));console.log(JSON.stringify(row))}
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
