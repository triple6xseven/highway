// Audit only: repeated deterministic City routes at 120 Hz physics and 1–3 Hz
// native WebGL rendering. Software GL is not an iPhone performance benchmark.
// Counts explicit GL object lifetimes and requested buffer storage, not RSS,
// driver-private caches, Apple GPU allocations or leaked JS objects without GL names.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--js-flags=--expose-gc']})
  const ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'retention-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text());if(m.text().startsWith('RETENTION '))console.log(m.text().slice(10))})
  await page.goto(url+'retention-fixture')
  const stationaryOnly=process.argv.includes('--stationary'),cadence=process.argv.includes('--quick')?120:40
  const result=await page.evaluate(async ({stationaryOnly,cadence})=>{
    let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const glp=WebGL2RenderingContext.prototype,counts={},stores=new WeakMap()
    for(const kind of ['Buffer','Texture','Framebuffer','Renderbuffer','VertexArray','Program','Shader']){
      const create=glp['create'+kind],drop=glp['delete'+kind],valid=new WeakSet()
      counts[kind]=0
      glp['create'+kind]=function(...args){
        const obj=create.apply(this,args);if(obj){counts[kind]++;valid.add(obj)}return obj
      }
      glp['delete'+kind]=function(obj){
        if(valid.has(obj)){counts[kind]--;valid.delete(obj)}
        if(kind==='Buffer'&&stores.has(obj)){bytes-=stores.get(obj);stores.delete(obj)}
        return drop.apply(this,arguments)
      }
    }
    let bytes=0,allocations=0,uploaded=0
    const alloc=glp.bufferData
    glp.bufferData=function(target,data,usage,offset=0,length=0){
      const ret=alloc.apply(this,arguments)
      const binding=target===this.ARRAY_BUFFER?this.ARRAY_BUFFER_BINDING:target===this.ELEMENT_ARRAY_BUFFER?this.ELEMENT_ARRAY_BUFFER_BINDING:
        target===this.COPY_WRITE_BUFFER?this.COPY_WRITE_BUFFER_BINDING:target===this.COPY_READ_BUFFER?this.COPY_READ_BUFFER_BINDING:
        target===this.UNIFORM_BUFFER?this.UNIFORM_BUFFER_BINDING:target===this.TRANSFORM_FEEDBACK_BUFFER?this.TRANSFORM_FEEDBACK_BUFFER_BINDING:null
      if(binding!==null){
        const obj=this.getParameter(binding),unit=data?.BYTES_PER_ELEMENT??1,sz=typeof data==='number'?data:length?length*unit:(data?.byteLength??0)-offset*unit
        if(obj){bytes+=sz-(stores.get(obj)||0);stores.set(obj,sz);allocations++;uploaded+=sz}
      }
      return ret
    }
    const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'auto',effects:'full',resolution:80,reflections:'full',shadows:'auto'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},gfx,'ultra')
    let status;const deadline=Date.now()+90000
    while((status=w.requestCityVisuals())!=='ready'){if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status);await new Promise(r=>setTimeout(r,20))}
    const g=new City(23223),gl=w.renderer.getContext(),results=[]
    const ids=['rush','solstice','long','seeds']
    function read(name){
      gl.finish();window.gc?.()
      const r=w.report(),n={name,time:Math.round(g.time),metres:Math.round(g.player.s),location:g.lastStop,geometry:r.geometries,textures:r.textures,programs:r.shaders,
        counts:{...counts},bytes,allocations,uploaded,stream:{live:r.cityStream.liveBytes,spare:r.cityStream.spareBytes},cityResident:r.cityResident,samples:r.samples,
        heap:performance.memory?.usedJSHeapSize??null,resolution:r.resolution,pc:r.pcEffects,error:gl.getError(),lost:gl.isContextLost()}
      results.push(n);console.log('RETENTION '+JSON.stringify(n));return n
    }
    function select(pc){gfx.pc=pc;w.setQuality('ultra',true)}
    function pose(id){if(!g.travel(id,0))throw Error('Invalid City parking '+id);g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}}
    const drive=()=>{
      for(let j=0;j<1080;j++){
        g.step(1/120,{throttle:.65,steer:.12*Math.sin(j/180)})
        if(j%cadence===0)w.draw(g,false,'chase',1/12,0,false)
      }
    }
    select(false);pose(ids[0]);for(let i=0;i<5;i++)w.draw(g,false,'chase',1/60,0,false)
    read('warm-first')
    for(let lap=0;lap<(stationaryOnly?0:6);lap++){
      if(lap===2||lap===4)select(true)
      if(lap===3||lap===5)select(false)
      for(const id of ids){pose(id);drive()}
      pose(ids[0]);for(let i=0;i<5;i++)w.draw(g,false,'chase',1/60,0,false)
      read('lap-'+(lap+1))
    }
    // Same scene, same stationary pose, repeatedly switch 4x/0x/4x.
    for(let n=0;n<6;n++){
      select(true);for(let i=0;i<3;i++)w.draw(g,false,'chase',0,0,false)
      read('on-'+n)
      select(false);for(let i=0;i<3;i++)w.draw(g,false,'chase',0,0,false)
      read('off-'+n)
    }
    const beforePark=read('before-park');w.suspendSurface()
    read('parked');w.resumeSurface()
    for(let i=0;i<8;i++)w.draw(g,false,'chase',0,0,false)
    read('resumed')
    w.dispose();return results
  },{stationaryOnly,cadence})
  console.log('Errors',errors)
  assert.deepEqual(errors,[])
  assert(result.every(x=>!x.lost&&x.error===0))
  const lifetime=x=>({counts:x.counts,bytes:x.bytes,geometry:x.geometry,textures:x.textures,programs:x.programs,samples:x.samples})
  for(const name of ['on','off']){
    const toggles=result.filter(x=>x.name.startsWith(name+'-'))
    if(stationaryOnly)for(const sample of toggles.slice(1))assert.deepEqual(lifetime(sample),lifetime(toggles[0]),'same stationary '+name+' allocation profile')
  }
  const parked=result.find(x=>x.name==='parked'),before=result.find(x=>x.name==='before-park'),resume=result.find(x=>x.name==='resumed')
  assert.equal(parked.cityResident,0)
  assert(parked.bytes<before.bytes)
  if(stationaryOnly){assert.equal(resume.bytes,before.bytes);assert.equal(resume.geometry,before.geometry)}

}finally{await browser?.close();await server.close()}
