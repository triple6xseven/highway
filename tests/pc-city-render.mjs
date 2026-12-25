import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pc-city-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'pc-city-fixture')
  const result=await page.evaluate(async()=>{
    let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:80,reflections:'full',shadows:'auto'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},gfx,'ultra')
    let status;const deadline=Date.now()+90000
    while((status=w.requestCityVisuals())!=='ready'){if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status);await new Promise(r=>setTimeout(r,20))}
    const g=new City(23223),gl=w.renderer.getContext()
    if(!g.travel('solstice',0,{x:846,z:-921,azimuth:Math.atan2(12,16)}))throw Error('Invalid City parking')
    g.time=20;g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
    function draw(pc){
      gfx.pc=pc;w.setQuality('ultra',true)
      for(let i=0;i<5;i++)w.draw(g,false,'bonnet',0,0,false)
      const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const r=w.report()
      return {pixels,draws:r.draws,pc:r.pcEffects,error:gl.getError(),resolution:r.resolution}
    }
    const a=draw(false),b=draw(true),c=draw(false)
    function diff(x,y){let n=0;for(let i=0;i<x.length;i+=4)if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])n++;return n}
    const result={changed:diff(a.pixels,b.pixels),restored:diff(a.pixels,c.pixels),draws:[a.draws,b.draws,c.draws],active:[a.pc,b.pc,c.pc],errors:[a.error,b.error,c.error],resolutions:[a.resolution,b.resolution,c.resolution]}
    w.dispose();return result
  })
  console.log(result,errors)
  assert.deepEqual(errors,[]);assert.deepEqual(result.errors,[0,0,0]);assert.deepEqual(result.active,[false,true,false])
  assert(result.changed>100);assert.equal(result.restored,0);assert(result.draws.every(x=>x>0))
  assert.deepEqual(result.resolutions[0],result.resolutions[1]);assert.deepEqual(result.resolutions[0],result.resolutions[2])
}finally{await browser?.close();await server.close()}
