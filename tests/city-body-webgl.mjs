import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

// Production City renderer with a read-only probe after the real hero.rotation.set().
const root=resolve(process.argv[2]||'.')
const req=createRequire(join(root,'package.json'))
const {createServer}=await import(pathToFileURL(req.resolve('vite')))
const {chromium}=req('playwright')
const cache=await mkdtemp(join(tmpdir(),'highway-city-jump-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
 optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
 server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
 plugins:[{name:'read-city-jump-pose',enforce:'pre',configureServer(s){s.middlewares.use((request,response,next)=>{
   if(request.url!=='/city-jump')return next()
   response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset="utf-8"><canvas id="world"></canvas><canvas id="dash"></canvas>')
 })},transform(code,id){
   if(basename(dirname(id))!=='city'||basename(id)!=='view.js')return
   let matched=false
   const next=code.replace(/    hero\.rotation\.set\([^\n]*\)/,line=>{
     matched=true;return line+'\n    globalThis.qaRootPitch?.(p,hero.rotation.x)'
   })
   assert(matched,'Local hero rotation hook missing')
   return next
 }}]})
let browser
try{
 await server.listen()
 const origin=new URL(server.resolvedUrls.local[0]).origin
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
 const ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
 await ctx.routeWebSocket('**/*',s=>s.close())
 const page=await ctx.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
 await page.goto(origin+'/city-jump')
 const result=await page.evaluate(async()=>{
  let seed=42772; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
  const gfx=normalizeGraphics({adaptiveQuality:false,aa:'auto',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
  const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
  let status;const deadline=Date.now()+90000
  while((status=w.requestCityVisuals())!=='ready'){if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status);await new Promise(r=>setTimeout(r,20))}
  const g=new City(101,0,'sport');g.travel('roofs')
  const rows=[];let tick=0
  globalThis.qaRootPitch=(p,x)=>rows.push({tick,air:p.airborne,raw:p.airPitch,rendered:x,child:p.pitch})
  const draw=()=>w.draw(g,false,'chase',1/120,0,false)
  draw()
  for(tick=1;tick<=1070;tick++){
   g.step(1/120,{throttle:1})
   if(tick>=1047)draw()
  }
  const i=rows.findIndex((r,i)=>i>0&&r.air&&!rows[i-1].air),v=rows[i],u=rows[i-1]
  if(v?.tick!==1050)throw Error('Did not sample the exact second roof lip')
  const deg=x=>+(Math.abs(x)*180/Math.PI).toFixed(4)
  const info=w.report(),gl=w.renderer.getContext()
  return {tick:v.tick,samples:rows.length,draws:info.draws,triangles:info.triangles,resolution:info.resolution,
   rawRootDeg:deg(v.raw-u.raw),renderedRootDeg:deg(v.rendered-u.rendered),
   rawCompositeDeg:deg(v.raw+v.child-u.raw-u.child),renderedCompositeDeg:deg(v.rendered+v.child-u.rendered-u.child),
   error:gl.getError(),afterWindowExact:rows.at(-1).raw===rows.at(-1).rendered}
 })
 assert.deepEqual(errors,[]);assert.equal(result.error,0);assert(result.draws>0&&result.triangles>1000&&result.afterWindowExact)
 assert(result.rawRootDeg>4.5&&result.renderedRootDeg<.2)
 console.log(JSON.stringify(result))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
