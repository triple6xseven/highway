import assert from 'node:assert/strict'
import {mkdtemp, rm, writeFile} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

// cd candidate && node tests/city-frame-parity.mjs ../base . /tmp/city-frames.json
// Compare production City renderers, not screenshots of menus or simulated GL.
const [baseArg,headArg,out]=process.argv.slice(2)
assert(baseArg&&headArg,'Supply baseline and candidate checkouts')
const base=resolve(baseArg),head=resolve(headArg),req=createRequire(join(head,'package.json'))
const {createServer}=await import(pathToFileURL(req.resolve('vite')))
const {chromium}=req('playwright')
const shots=[
 ['windglass','solstice',846,-921,Math.atan2(12,16)],['copper','giant',837,256,Math.atan2(-16,-12)],
 ['moonchalk','astral',717,743,Math.atan2(-15,-11)],
 ['vinyl-40','glass',685.650058242958,-963.8156768723985,0],
 ['lantern-28','glass',357.99238294600974,-992.9504555114545,-Math.PI/2],
 ['flowers-74','glass',443.2615759870969,-839.6552128322751,0],
 ['reef-27','glass',240.28064704867546,-996.1442855037749,Math.PI/2]
]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
async function run(root,omit){
 const cache=await mkdtemp(join(tmpdir(),'highway-city-frames-')),ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
 const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
   server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,req.resolve('vite/package.json').split('/vite/package.json')[0]]}},plugins:[{
   name:'fixed-city-poses',enforce:'pre',configureServer(s){s.middlewares.use((req,res,next)=>{
     if(req.url!=='/city-frames')return next()
     res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8"><canvas id="world"></canvas><canvas id="dash"></canvas>')
   })},
   transform(code,id){
    if(omit&&id.endsWith('/src/city/vista-landmarks.js')){
      const needle='export function paintVistaLandmark(mesh,tile){';assert(code.includes(needle))
      return code.replace(needle,needle+' return false;')
    }
    if(omit&&id.endsWith('/src/city/shopfronts.js')){
      const needle='export function storefront(m,b){';assert(code.includes(needle))
      return code.replace(needle,needle+' if([40,28,74,27].includes(b.serial))return;')
    }
   }}]})
 try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(origin+'/city-frames')
  const result=await page.evaluate(async shots=>{
    let seed=42772; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'auto',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
    w.setRange('far')
    let status;const deadline=Date.now()+90000
    while((status=w.requestCityVisuals())!=='ready'){if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status);await new Promise(r=>setTimeout(r,20))}
    const g=new City(23223),gl=w.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info'),gpu=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),cases=[]
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    for(const [label,spot,x,z,azimuth] of shots){
      if(!g.travel(spot,0,{x,z,azimuth}))throw Error('Invalid City parking: '+label)
      g.time=20;g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
      for(let i=0;i<5;i++)w.draw(g,false,'bonnet',0,0,false)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))].map(x=>x.toString(16).padStart(2,'0')).join('')
      let n=0,sum=0,sq=0;for(let i=0;i<pixels.length;i+=4*43){let v=pixels[i];n++;sum+=v;sq+=v*v}
      const {draws,triangles,quality,samples,resolution,aa,reflections,shadows,lightFx,adaptiveQuality}=w.report()
      cases.push({label,sha256:digest,draws,triangles,quality,samples,resolution,aa,reflections,shadows,lightFx,adaptiveQuality,contrast:+Math.sqrt(sq/n-(sum/n)**2).toFixed(2),glError:gl.getError()})
    }
    return {gpu,cases}
  },shots)
  assert.deepEqual(errors,[])
  assert.equal(new Set(result.cases.map(r=>r.sha256)).size,shots.length)
  for(const f of result.cases){assert(f.draws>0&&f.triangles>1000&&f.contrast>8&&!f.glError);assert.equal(f.quality,'ultra');assert.equal(f.samples,4);assert(!f.lightFx&&!f.adaptiveQuality&&f.reflections);assert.deepEqual(f.resolution,[864,480])}
  console.log(omit?'omission controls passed':root+' rendered '+shots.length+' City poses')
  return result
 }finally{await ctx.close();await server.close();await rm(cache,{recursive:true,force:true})}
}
try{
 const before=await run(base,false),repeat=await run(base,false),after=await run(head,false),control=await run(base,true)
 assert.deepEqual(before,repeat,'A/A not deterministic');assert.deepEqual(before,after,'A/B pixel or draw-contract difference')
 for(let i=0;i<shots.length;i++)assert.notEqual(before.cases[i].sha256,control.cases[i].sha256,'Object omission did not change image at '+shots[i][0])
 const report={browser:browser.version(),gpu:before.gpu,method:'Independent base, base repeat and candidate frames compared byte-for-byte by full framebuffer SHA-256; a fourth run omitted the three new landmark meshes and four selected storefronts to guard against vacuous matches.',results:before.cases.map((f,i)=>({...f,omission:control.cases[i].sha256})),limitations:'Fixed City poses on this software GPU; not a device performance measurement or all possible views.'}
 if(out)await writeFile(out,JSON.stringify(report,null,2)+'\n')
 console.log('PASS '+shots.length+' City captures; identical full frames and controls differ')
}finally{await browser.close()}
