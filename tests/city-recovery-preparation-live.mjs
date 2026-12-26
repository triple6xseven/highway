// Production City entry, exact recovery sprite event with/without explicit
// preparation. No private ride capture, no GPU timing claim for a phone.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:720,height:332},deviceScaleFactor:1,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[]
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'recovery-city'?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{display:block;width:720px;height:332px}</style>'}):r.continue())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await p.goto(url+'recovery-city')
  const rows=await p.evaluate(async pc=>{
    const [{makeWorld},{City},{normalizeGraphics},{startRecovery}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js'),import('/src/recovery-pulse.js')])
    const result=[]
    for(const prewarm of [false,true]){
      let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
      const gfx=normalizeGraphics({pc,adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:65,shadows:'off',reflections:'simple'})
      const w=await makeWorld(canvas,dash,null,{ios:true,android:false,tier:'compact'},gfx,'ultra')
      const r=w.renderer,gl=r.getContext()
      try{
        let d=Date.now()+100000,calls=0
        while(!w.warmCity(8,null,0,prewarm)){if(Date.now()>d)throw Error('warm City timeout');await new Promise(r=>setTimeout(r,10));calls++}
        const g=new City(23223,31,'sport')
        if(!g.travel('opal',0,{x:-700,z:6,azimuth:-Math.PI*.52}))throw Error('City fixture')
        g.time=22;g.player.v=0
        g.weather={rain:.22,wet:.2,fog:.06,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
        function frame(){
          w.draw(g,false,'chase',0,0,false)
          const b=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,b)
          return b
        }
        for(let i=0;i<5;i++)frame()
        const count=()=>({shaders:r.info.programs.length,textures:r.info.memory.textures,geometries:r.info.memory.geometries})
        const before=count(),pixels0=frame();startRecovery(g.player)
        const pixels=frame(),after=count()
        const delta=Object.fromEntries(Object.keys(before).map(k=>[k,after[k]-before[k]]))
        let eventPixels=0
        for(let i=0;i<pixels.length;i+=4)eventPixels+=[0,1,2].some(j=>pixels[i+j]!==pixels0[i+j])
        result.push({prewarm,calls,delta,eventPixels,pixels:[...pixels],error:gl.getError()})
      }finally{w.dispose();canvas.remove();dash.remove()}
    }
    const a=result[0].pixels,b=result[1].pixels
    let changed=0,strong=0
    for(let i=0;i<a.length;i+=4){const d=Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])));changed+=d>0;strong+=d>=3}
    for(const row of result)delete row.pixels
    return {result,changed,strong}
  },process.argv.includes('--pc'))
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  const [cold,warm]=rows.result
  assert(cold.eventPixels>20&&warm.eventPixels>20)
  assert.deepEqual(cold.delta,{shaders:1,textures:1,geometries:1})
  assert.deepEqual(warm.delta,{shaders:0,textures:0,geometries:0})
  assert(rows.strong<=5,'same fixed City pixels, at most tiny unrelated jitter')
  assert.equal(cold.error,0);assert.equal(warm.error,0)
}finally{await browser?.close();await server.close()}
