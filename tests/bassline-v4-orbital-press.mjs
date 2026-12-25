// Fixed world-space camera, real sky material, one local three.js renderer.
// A/B timbres exchange bins within bands while keeping every aggregate
// (including pulse, phase and clock) identical. Earlier versions painted
// exactly the same sky in this case. No radio streams are loaded.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {mkdtemp,mkdir,rm,writeFile,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'orbital-press-'))
const option=key=>process.argv.find(x=>x.startsWith(key+'='))?.slice(key.length+1)
const base=option('--base'),photos=option('--photos'),files=new Map()
if(base)for(const name of ['touge-sky','touge-bassline-sky']){
  const code=execFileSync('git',['show',base+':src/'+name+'.js'],{cwd:root,encoding:'utf8'})
  files.set(join(root,'src/__prev-'+name+'.js'),code.replace("'./touge-bassline-sky.js'","'./__prev-touge-bassline-sky.js'"))
}
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}},
  plugins:[{name:'previous-sky',enforce:'pre',resolveId(id){
    if(id.startsWith('/src/__prev-'))return join(root,id)
    if(id.startsWith('./__prev-'))return join(root,'src',id)
  },load(id){return files.get(id)}}]})
server.middlewares.use('/sky-fixture',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8>')})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close());await page.goto(origin+'/sky-fixture')
  const result=await page.evaluate(async({compare,photo,bench})=>{
    const [T,{passSky},{asphalt}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/touge-sky.js'),import('/src/asphalt.js')])
    const old=compare?(await import('/src/__prev-touge-sky.js')).passSky:null
    const noise=asphalt(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),gl=renderer.getContext()
    const u={clock:{value:2},rough:{value:noise},musicBass:{value:0},musicPulse:{value:0},musicLevel:{value:0},
      musicBands:{value:new Float32Array(16)},musicAccent:{value:new T.Vector3()},musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()}}
    const cam=new T.PerspectiveCamera(54,1,.1,850),scenes=[new T.Scene(),new T.Scene()],skies=[passSky(scenes[0],u),old?.(scenes[1],u)]
    const proofs=[],shots=[],timings=[]
    for(const [w,h,heading] of [[896,414,0],[414,896,0],[896,414,.67],[896,414,Math.PI]]){
      renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();cam.position.set(0,6,10);cam.rotation.x=-.065;cam.updateMatrixWorld()
      function capture(variant,offset,route=16,shot='',accent=-1){
        const off=offset<0
        for(let i=0;i<16;i++)u.musicBands.value[i]=off?0:(i+offset)%2===0?.97:.13
        u.musicAccent.value.setScalar(0);if(accent>=0)u.musicAccent.value.setComponent(accent,.85)
        u.musicBass.value=off?0:.55;u.musicPulse.value=off?0:.16;u.musicLevel.value=off?0:.53
        u.musicEnergy.value.setScalar(off?0:.55);u.musicPhase.value.set(off?0:.63,off?0:.28,off?0:.79)
        skies[variant](cam,heading,800,cam,route);renderer.render(scenes[variant],cam)
        if(route===16&&(renderer.info.render.calls!==1||renderer.info.render.triangles>1088||renderer.info.memory.textures!==1))throw Error('Sky resource budget changed: '+JSON.stringify([renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.textures]))
        if(shot&&photo)shots.push({name:w+'-'+heading+'-'+shot,png:renderer.domElement.toDataURL('image/png').split(',')[1]})
        const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a
      }
      function difference(a,b){let pixels=0,strong=0,total=0,max=0
        for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
          if(d>2)pixels++;if(d>75)strong++;total+=d;max=Math.max(max,d)}
        return {pixels,strong,max,mean:total/(w*h)}
      }
      const a=capture(0,0,16,'timbre-a'),b=capture(0,1,16,'timbre-b'),quiet=capture(0,-1,16,'quiet')
      const accents=[0,1,2].map(n=>difference(a,capture(0,0,16,'',n)))
      let previous=null,quietBase=null,vsBase=null,others=[]
      if(compare){
        const prev=capture(1,0,16,'v3-same-audio')
        previous=difference(prev,capture(1,1));vsBase=difference(prev,a);quietBase=difference(quiet,capture(1,-1))
        if(heading===0)for(const route of [8,11,13,15])others.push(difference(capture(0,0,route),capture(1,0,route)).max)
      }
      // Optional paired shader/readback timing on this driver only. Alternate
      // AB/BA order; warm shader programs and JIT before measuring.
      if(bench && compare && w>h && heading===0){
        function timed(v){
          const start=performance.now();capture(v,0);return performance.now()-start
        }
        timed(0);timed(1)
        for(let i=0;i<8;i++){const first=i%2;const a=timed(first),b=timed(1-first)
          timings.push(first?[a,b]:[b,a])}
      }
      proofs.push({w,h,heading,accents,frequency:difference(a,b),previous,vsBase,quietBase,others,repeat:difference(a,capture(0,0)).max})
    }
    const error=gl.getError();skies.forEach(s=>s?.release());renderer.dispose();noise.dispose();return {proofs,shots,error,timings}
  },{compare:!!base,photo:!!photos,bench:process.argv.includes('--bench')})
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  if(photos){await mkdir(photos,{recursive:true});for(const s of result.shots)await writeFile(join(photos,s.name+'.png'),Buffer.from(s.png,'base64'))}
  if(result.timings.length)console.log('Paired old/new sky draw + readback ms:',JSON.stringify(result.timings))
  for(const p of result.proofs){console.log(JSON.stringify(p))
    if(p.heading===0)assert(p.accents.every(x=>x.pixels>90 && x.strong<p.w*p.h*.04))
    assert.equal(p.repeat,0);assert(p.frequency.pixels>p.w*p.h*.001);assert(p.frequency.strong<p.w*p.h*.04)
    if(base){assert.equal(p.previous.max,0);assert.equal(p.quietBase.max,0);assert(p.others.every(n=>n===0))}
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
