// Fixed-camera A/B of the actual road mesh and shader, native pixel size.
// Pass --before=/path/to/parent/src/surface.js. No media or external I/O.
import assert from 'node:assert/strict'
import {readFile,mkdtemp,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),before=process.argv.find(s=>s.startsWith('--before='))?.slice(9)
assert(before,'Supply exact parent surface.js')
const source=await readFile(before,'utf8'),id=join(root,'src/__road_native_before__.js'),cache=await mkdtemp(join(tmpdir(),'road-native-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}},
  plugins:[{name:'exact-parent-source',resolveId(path){if(path==='/src/__road_native_before__.js')return id},load(path){if(path===id)return source}}]})
server.middlewares.use('/proof',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html>')})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text());if(m.text().startsWith('road-native:'))console.log(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await page.routeWebSocket('**/*',s=>s.close());await page.goto(origin+'/proof')
  const rows=await page.evaluate(async native=>{
    const [T,old,cur,{Visibility},{tougeCourse},binary]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/__road_native_before__.js'),import('/src/surface.js'),
      import('/src/visibility.js'),import('/src/touge-track.js'),WebAssembly.compileStreaming(fetch('/road.wasm'))])
    const W=native?3014:896,H=native?1393:414,r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(W,H)
    const cam=new T.PerspectiveCamera(54,W/H,.23,520)
    cam.position.set(.13,2.65,7.40);cam.lookAt(.12,.95,-10)
    r.setRenderTarget(target)
    const builds=[old,cur].map(m=>{
      const scene=new T.Scene(),road=m.surface(scene,new WebAssembly.Instance(binary).exports),u=road.u
      new Visibility(u).update(0,'ultra',0);u.storm={value:new T.Vector4()};u.resolution.value.set(W,H)
      u.aspect.value=W/H;u.clock.value=13.7;u.detail.value=u.fullMirror.value=1;u.horizonColor.value.set(.09,.03,.20)
      return {scene,road,u,apply:m.applyMusicScene}
    })
    const frames=[['Highway dry',null,'highway',0,0,0,0],['Highway rain',null,'highway',.78,.7,.5,1],
      ['Drift dry',null,'drift',0,.6,0,0],['Arcade fog',null,'arcade',.7,0,0,0],['Highway submerged',null,'highway',.3,.3,1,1],
      ['Sunline dry',11,'pass',0,0,0,0],['Sunline mist',11,'pass',.88,0,0,0],['Orbital rain',14,'pass',.82,.5,0,0],
      ['Bassline quiet',16,'pass',0,0,0,0],['Bassline signal',16,'pass',.62,0,0,0]]
    const bytes=()=>new Uint8Array(W*H*4)
    function prep(build,frame){
      const [name,idx,mode,fog,flow,deep,nitro]=frame,course=idx==null?null:tougeCourse(1,idx)
      build.road.update(540,79,!!course||mode==='drift',mode==='arcade',false,course)
      const u=build.u;u.storm.value.set(0,.35*fog,fog,0);u.flow.value=flow;u.submerged.value=deep;u.magic.value=deep;u.nitro.value=nitro
      build.apply(u,null,false)
      if(name==='Bassline signal')build.apply(u,{active:true,bands:new Float32Array(16).fill(.78),bass:.8,pulse:.5,level:.7,accents:new Float32Array(16).fill(.3)},true,.1)
    }
    function draw(build,buffer){r.render(build.scene,cam);r.readRenderTargetPixels(target,0,0,W,H,buffer);return buffer}
    function delta(a,b){let changed=0,painted=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){if(a[i]||a[i+1]||a[i+2])painted++
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));changed+=d>0;max=Math.max(max,d);sum+=d}
      return {changed,painted,max,mean:sum/(W*H)}}
    const result=[]
    for(const frame of native?frames.filter(x=>x[0]==='Sunline mist'||x[0]==='Highway dry'):frames){
      for(const b of builds)prep(b,frame)
      const a=draw(builds[0],bytes()),b=draw(builds[1],bytes())
      const d=delta(a,b)
      const noise=delta(b,draw(builds[1],bytes()))
      result.push({name:frame[0],...d,repeatNoise:noise.changed})
      console.log('road-native:'+JSON.stringify(result.at(-1)))
    }
    if(gl.getError()!==0)throw Error('GL error')
    target.dispose();r.dispose();return result
  },process.argv.includes('--native'))
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const row of rows)assert(row.changed<=row.repeatNoise&&row.max<2,JSON.stringify(row))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
