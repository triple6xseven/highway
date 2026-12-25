// Fixed-pose A/B of the actual mountain mesh and its road shader. Only
// synthetic, scalar spectrum values enter this test. No radio or media.
import assert from 'node:assert/strict'
import {readFile,mkdtemp,realpath,rm,writeFile,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const before=process.argv.find(s=>s.startsWith('--before='))?.slice(9)
assert(before,'Pass --before=/path/to/v3/src/surface.js for the equal-input A/B.')
const out=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const base=await readFile(before,'utf8'),id=join(root,'src/__bassline_v3__.js')
const cache=await mkdtemp(join(tmpdir(),'bassline-v4-road-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}},
  plugins:[{name:'read-exact-parent',enforce:'pre',resolveId(path){if(path==='/src/__bassline_v3__.js')return id},
    load(path){if(path===id)return base}}]})
server.middlewares.use('/road-proof',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8">')})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await page.routeWebSocket('**/*',s=>s.close());await page.goto(origin+'/road-proof')
  const result=await page.evaluate(async(wantPhotos)=>{
    const [T,old,cur,{Visibility},{tougeCourse},binary]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/__bassline_v3__.js'),import('/src/surface.js'),
      import('/src/visibility.js'),import('/src/touge-track.js'),WebAssembly.compileStreaming(fetch('/road.wasm'))])
    const W=480,H=270,r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(W,H)
    const cam=new T.PerspectiveCamera(54,W/H,.23,520)
    cam.position.set(.13,2.65,7.40);cam.lookAt(.12,.95,-10)
    r.setRenderTarget(target)
    const builds=[old,cur].map(m=>{
      const scene=new T.Scene(),road=m.surface(scene,new WebAssembly.Instance(binary).exports),u=road.u
      new Visibility(u).update(0,'high',0);u.storm={value:new T.Vector4()};u.resolution.value.set(W,H)
      u.aspect.value=W/H;u.clock.value=13.7;u.detail.value=u.fullMirror.value=1;u.horizonColor.value.set(.09,.03,.20)
      return {scene,road,u,apply:m.applyMusicScene}
    })
    const exactClassic=builds[0].scene.children[0].material.fragmentShader===builds[1].scene.children[0].material.fragmentShader
    const frames=[null,...[0,1,2,3].map(g=>({active:true,bands:Float32Array.from({length:16},(_,i)=>
      (g===3 || (g===0?i<4:g===1?i>=4&&i<10:i>=10))?.91:.02),level:.51,pulse:g===0||g===3?.67:0,bass:g===0||g===3?.87:.02}))]
    const route=tougeCourse(1,16),bytes=()=>new Uint8Array(W*H*4)
    function prep(build,station,shape,active=true){
      build.road.update(station,79,true,false,false,route)
      build.apply(build.u,null,false)
      for(let i=0;i<24;i++)build.apply(build.u,shape,active,1/60)
    }
    function draw(build,buffer){r.render(build.scene,cam);r.readRenderTargetPixels(target,0,0,W,H,buffer);return buffer}
    function delta(a,b){
      let changed=0,large=0,sum=0
      for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));changed+=d>3;large+=d>90;sum+=d}
      return {changed,large,mean:sum/(W*H)}
    }
    function png(data){
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
      const ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H),lut=Uint8Array.from({length:256},(_,i)=>Math.round(255*(i<=.0031308*255?12.92*i/255:1.055*(i/255)**(1/2.4)-.055)))
      for(let i=0;i<W*H;i++){const j=4*((H-1-Math.floor(i/W))*W+i%W);for(let c=0;c<3;c++)img.data[4*i+c]=lut[data[j+c]];img.data[4*i+3]=255}
      ctx.putImageData(img,0,0);return canvas.toDataURL('image/png').split(',')[1]
    }
    const rows=[],photos={},cost=[],stats=[]
    for(const station of [16,540,1196,1948]){
      const captures=builds.map((build,b)=>{
        const cs=frames.map(f=>{prep(build,station,f);return draw(build,bytes())})
        prep(build,station,frames[4],false);const reduced=draw(build,bytes())
        stats.push({station,b,draws:r.info.render.calls,tris:r.info.render.triangles,reduced:delta(cs[0],reduced)})
        if(wantPhotos&&station===540)for(const [i,name] of ['quiet','bass','mid','treble','mix'].entries())photos[(b?'v4-':'v3-')+name]=png(cs[i])
        return cs
      })
      rows.push({station,revision:frames.map((_,i)=>delta(captures[0][i],captures[1][i])),
        attacks:(()=>{
          const b=builds[1],bed=frames[4]
          prep(b,station,bed);const rest=draw(b,bytes())
          return [0,1,2].map(g=>{
            const accents=new Float32Array(16);accents[[1,8,14][g]]=.56
            prep(b,station,{...bed,accents});return delta(rest,draw(b,bytes()))
          })
        })(),
        oldContrast:frames.slice(1).map((_,i)=>delta(captures[0][0],captures[0][i+1])),
        newContrast:frames.slice(1).map((_,i)=>delta(captures[1][0],captures[1][i+1])),
        lowVsHigh:delta(captures[1][1],captures[1][3])})
    }
    // Same native framebuffer readback, alternating AB/BA to reduce thermal
    // and scheduling bias. These indicative software timings are not phone FPS.
    const dest=bytes()
    builds.forEach(b=>prep(b,540,frames[4]))
    for(let i=0;i<14;i++){const pair=[]
      for(let k=0;k<2;k++){const b=(i+k)%2,start=performance.now();draw(builds[b],dest);pair[b]=performance.now()-start}
      if(i>=2)cost.push(pair)
    }
    const glError=gl.getError();target.dispose();r.dispose();return {rows,stats,cost,exactClassic,glError,photos}
  },!!out)
  const {photos,...report}=result;console.log(JSON.stringify(report))
  if(out){await mkdir(out,{recursive:true});for(const [name,data] of Object.entries(photos))await writeFile(join(resolve(out),name+'.png'),Buffer.from(data,'base64'))
    await writeFile(join(resolve(out),'report.json'),JSON.stringify(report,null,2))}
  assert.deepEqual(errors,[]);assert.equal(report.glError,0);assert(report.exactClassic)
  for(const row of report.rows){
    assert(row.revision.every(v=>v.changed>500),'The actual deck changes significantly at each site and timbre')
    assert(row.newContrast.every(v=>v.changed>100&&v.large<480*270*.10))
    assert(row.attacks.every(v=>v.changed>40&&v.large<480*270*.04),'Measured plucks still move contacts on an equally loud sustained bed')
    assert(row.lowVsHigh.changed>500,'Two timbres with the same loudness must give different road images')
  }
  assert(report.stats.every(x=>x.draws===1&&x.tris===report.stats[0].tris&&x.reduced.changed===0))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
