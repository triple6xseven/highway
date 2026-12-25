// Run from the candidate: CHROMIUM_EXECUTABLE=/path/to/chromium node
// tests/city-shopfront-pixels.mjs ../baseline [width height]. Set FACADE_CASE or FACADE_DESKTOP=1 for focused runs. Offline only.
// FACADE_NATIVE=1 uses a 2x viewport, 100% render scale and Ultra; e.g.
// FACADE_NATIVE=1 FACADE_CASE=glassline ... ../baseline 3014 1393
// Freeze the actual City scene and camera, swap *only* its facade fragment
// shaders, then read the whole framebuffer. A probe quantifies how much of
// each view really reaches the shop branch, not merely its projected box.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const base=process.argv[2]
assert(base,'Pass an unchanged baseline checkout')
const module=await import(pathToFileURL(resolve(base,'src/city/blocks-view.js')))
const baseline=module.facadeMaterial({}).fragmentShader
const width=Number(process.argv[3]??896),height=Number(process.argv[4]??414),native=process.env.FACADE_NATIVE==='1'
const dpr=native?2:1
const server=await createServer({root,cacheDir:root+'.local/facade-proof-vite',configFile:false,logLevel:'error',base:'/',
  optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))]}},
  plugins:[{name:'facade-viewport',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/facade-view')return next()
    res.setHeader('content-type','text/html');res.end('<!doctype html><canvas id="world"></canvas><canvas id="dash"></canvas>')
  })}}]})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const ctx=await browser.newContext({viewport:{width:Math.ceil(width/dpr),height:Math.ceil(height/dpr)},deviceScaleFactor:dpr,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.text().startsWith('Facade probe:'))console.log(m.text())})
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(origin+'/facade-view')
  const rows=await page.evaluate(async ({baseline,width,height,only,desktop,native})=>{
    if(native){
      // Preserve exact pixel aspect even for an odd native height between
      // two whole 2x CSS pixels. The projection uses this same viewport.
      Object.defineProperty(window,'innerWidth',{value:width/2})
      Object.defineProperty(window,'innerHeight',{value:height/2})
    }
    console.log('Facade probe: importing world')
    const [{makeWorld},{City},{normalizeGraphics},{facadeMaterial}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js'),import('/src/city/blocks-view.js')])
    const shader=facadeMaterial({}).fragmentShader
    const front='gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));'
    const witness=shader.replace(front,front+'\nif(kind==1.&&abs(n.y)<.5&&v.y>=.16&&v.y<4.32)gl_FragColor=vec4(0.,1.,0.,1.);')
    if(shader===baseline||shader===witness)throw Error('Missing paired facade programs')
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:native?100:80,reflections:'simple'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,
      {ios:!desktop,android:false,tier:'standard'},gfx,native?'ultra':'high')
    console.log('Facade probe: preparing City')
    w.setRange('far')
    let status;const deadline=Date.now()+120000
    while((status=w.requestCityVisuals())!=='ready'){
      if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status)
      await new Promise(resolve=>setTimeout(resolve,20))
    }
    const g=new City(1),r=w.renderer,gl=r.getContext()
    console.log('Facade probe: City ready')
    const output=[]
    for(const [name,x,z,azimuth,weather] of [
      ['slalom',480,-293,0,'clear'],['glassline',480,51,0,'clear'],
      ['west frontage',-156,-12,0,'clear'],['glassline rain',480,51,0,'rain']]){
      if(only&&only!==name)continue
      if(!g.travel('long',0,{x,z,azimuth}))throw Error('Travel failed: '+name)
      g.time=20;g.weather={rain:weather==='rain'?.7:0,wet:weather==='rain'?.8:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
      const original=r.render;let scene,eye;const calls=[]
      r.render=function(s,c){if(c.isPerspectiveCamera){scene=s;eye=c;calls.length=0}calls.push([s,c,r.getRenderTarget(),s.material]);return original.call(this,s,c)}
      try{for(let i=0;i<2;i++)w.draw(g,false,'bonnet',0,0,false)}finally{r.render=original}
      if(!scene||!eye)throw Error('Actual City camera not rendered')
      const affected=new Set()
      scene.traverseVisible(o=>{if(o.material?.fragmentShader===shader)affected.add(o.material)})
      if(!affected.size)throw Error('No visible facade geometry')
      const frame=mode=>{
        const code=[baseline,shader,witness][mode]
        // Keep the material ID and thus Three's opaque ordering unchanged.
        for(const mat of affected){mat.fragmentShader=code;mat.needsUpdate=true}
        try{
          // The shipping default buffer has no depth. Replay through the
          // shipping private scene target, bloom and final color resolve.
          for(const [s,c,target,material] of calls){
            const prev=s.material
            if(material)s.material=material
            try{r.setRenderTarget(target);r.render(s,c)}finally{if(material)s.material=prev}
          }
          const data=new Uint8Array(width*height*4)
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
          const target=calls[0][2],raw=new Uint8Array(target.width*target.height*4)
          r.readRenderTargetPixels(target,0,0,target.width,target.height,raw)
          return {data,raw}
        }finally{for(const mat of affected){mat.fragmentShader=shader;mat.needsUpdate=true}}
      }
      const A=frame(0),B=frame(1),C=frame(2),{data:repeat}=frame(0)
      const a=A.data,b=B.data,c=C.data
      let changed=0,unstable=0,shops=0,rawShops=0,rawChanged=0,peak=0
      for(let j=0;j<a.length;j+=4){
        const d=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))
        if(d){changed++;peak=Math.max(peak,d)}
        if(a[j]!==repeat[j]||a[j+1]!==repeat[j+1]||a[j+2]!==repeat[j+2])unstable++
        if(b[j]!==c[j]||b[j+1]!==c[j+1]||b[j+2]!==c[j+2])shops++
      }
      for(let j=0;j<A.raw.length;j+=4){
        if(A.raw[j]!==B.raw[j]||A.raw[j+1]!==B.raw[j+1]||A.raw[j+2]!==B.raw[j+2])rawChanged++
        if(C.raw[j]!==B.raw[j]||C.raw[j+1]!==B.raw[j+1]||C.raw[j+2]!==B.raw[j+2])rawShops++
      }
      output.push({name,rawChanged,rawShops,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],affected:affected.size,changed,peak,unstable,shops,glError:gl.getError()})
      console.log('Facade probe: '+JSON.stringify(output.at(-1)))
    }
    return output
  },{baseline,width,height,native,only:process.env.FACADE_CASE,desktop:process.env.FACADE_DESKTOP==='1'})
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  assert(rows.some(q=>q.shops>100),'Shop path must be visible')
  for(const q of rows){assert.deepEqual(q.buffer,[width,height]);assert.equal(q.glError,0);assert.equal(q.unstable,0);assert.equal(q.changed,0);assert.equal(q.rawChanged,0)}
}finally{await browser?.close();await server.close()}
