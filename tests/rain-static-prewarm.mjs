// Real World rendering in two independent mobile contexts. Only the optional
// static attribute upload changes; neither run pretends to measure iPhone FPS.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'rain-static-vite-'))
const modules=dirname(dirname(fileURLToPath(import.meta.resolve('vite/package.json'))))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}},plugins:[{name:'rain-static-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/rain-static')return next();res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id=world></canvas><canvas id=dash></canvas>')
  })}}]})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const runs=[]
  for(const warm of [false,true]){
    const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],viewport:{width:1005,height:464},screen:{width:1005,height:464},deviceScaleFactor:3,serviceWorkers:'block'})
    const errors=[]
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'?r.continue():r.abort())
      await ctx.routeWebSocket('**/*',s=>s.close())
      const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await page.goto(origin+'/rain-static')
      const run=await page.evaluate(async warm=>{
        let seed=42772; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
        const [{makeWorld},{Race},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/race.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
        const graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
        const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},graphics,'ultra')
        const r=w.renderer,gl=r.getContext(),menu=new Race(668),city=new City(23223,31,'sport')
        const empty=()=>({bytes:0,sizes:[],draws:0,links:0,clears:0});let work=empty()
        for(const name of ['bufferData','bufferSubData','drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced','linkProgram','clear']){
          const original=gl[name].bind(gl)
          gl[name]=function(...args){
            if(name==='bufferData'||name==='bufferSubData'){
              const data=args[name==='bufferData'?1:2],unit=data?.BYTES_PER_ELEMENT??1,offset=args[3]??0,length=args[4]??0
              const bytes=typeof data==='number'?data:length?length*unit:Math.max(0,(data?.byteLength??0)-offset*unit)
              work.bytes+=bytes;work.sizes.push([name,bytes])
            }else if(name==='linkProgram')work.links++;else if(name==='clear')work.clears++;else work.draws++
            return original(...args)
          }
        }
        const measured=fn=>{gl.finish();work=empty();const start=performance.now();fn();return {...work,submitMs:+(performance.now()-start).toFixed(3)}}
        const hash=()=>{gl.finish();const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return crypto.subtle.digest('SHA-256',bytes).then(n=>Array.from(new Uint8Array(n),b=>b.toString(16).padStart(2,'0')).join(''))}
        try{
          menu.time=20;w.draw(menu,true,'chase',0,0,false)
          const before=hash();let stage=measured(()=>{if(warm)w.warmRideEffects(false,()=>true)})
          const after=hash();const repeat=measured(()=>w.warmRideEffects(false))
          const deadline=Date.now()+90000
          while(w.requestCityVisuals()!=='ready'){if(w.cityVisualStatus==='failed'||Date.now()>deadline)throw Error('City preparation failed');await new Promise(r=>setTimeout(r,20))}
          if(!city.travel('glass',0,{x:-840,z:60,azimuth:0}))throw Error('Invalid fixed City pose')
          city.time=20;city.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          for(let i=0;i<3;i++){w.draw(city,false,'chase',1/60,0,false);city.time+=1/60}
          const frames=[]
          for(const [label,rain,wet] of [['dry',0,0],['first-rain',.2,.1],['steady-rain',.2,.1],['dry-return',0,0],['repeat-rain',.2,.1]]){
            city.weather.rain=rain;city.weather.wet=wet
            const row=measured(()=>w.draw(city,false,'chase',1/60,0,false)),proof=hash(),report=w.report();city.time+=1/60
            frames.push({label,work:row,proof,resolution:report.resolution,samples:report.samples,aa:report.aa,draws:report.draws,triangles:report.triangles,rain:report.weatherDraw,error:gl.getError()})
          }
          for(const row of frames)row.proof=await row.proof
          return {warm,stage,repeat,menu:[await before,await after],frames}
        }finally{w.dispose()}
      },warm)
      assert.deepEqual(errors,[])
      runs.push(run)
    }finally{await ctx.close()}
  }
  const [cold,hot]=runs
  assert.equal(cold.menu[0],hot.menu[0]);assert.equal(hot.menu[0],hot.menu[1],'optional upload must not render or clear the menu')
  assert.equal(hot.stage.draws,0);assert.equal(hot.stage.links,0);assert.equal(hot.stage.clears,0)
  assert.equal(hot.stage.bytes,17968,'only the immutable quad and seed attributes')
  assert(!hot.repeat.sizes.some(([,n])=>n===17920),'no duplicate rain seed upload')
  const normalized=run=>run.frames.map(({work,...row})=>row)
  assert.deepEqual(normalized(cold),normalized(hot))
  for(const row of hot.frames){assert.equal(row.error,0);assert.deepEqual(row.resolution,[3015,1392]);assert.equal(row.samples,0)}
  const on=1
  assert(cold.frames[on].rain.curtain>0)
  assert.equal(cold.frames[on].work.bytes-hot.frames[on].work.bytes,hot.stage.bytes,'move bytes out of the first real rain submission')
  assert(cold.frames[on].work.sizes.some(([,n])=>n===17920)&&!hot.frames[on].work.sizes.some(([,n])=>n===17920))
  const sum=run=>run.stage.bytes+run.frames.reduce((n,row)=>n+row.work.bytes,0)
  assert.equal(sum(cold),sum(hot),'same total requested bytes, not a second geometry copy')
  console.log(JSON.stringify({resolution:hot.frames[on].resolution,firstRain:{cold:cold.frames[on].work,warm:hot.frames[on].work},idle:hot.stage,totalBytes:[sum(cold),sum(hot)],pixelIdentical:hot.frames.length,noDrawNoClear:true}))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
