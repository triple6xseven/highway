// Actual finite City render; only the distant mesh is ablated. No mock geometry.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:720,height:332},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'native-orbital-distance'
    ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{display:block;width:720px;height:332px}</style>'}):r.continue())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'native-orbital-distance')
  const results=await page.evaluate(async()=>{
    const [{makeWorld},{City},{climbByIndex,crest},{ridgePoint},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js')])
    const rows=[]
    for(const mobile of [false,true]){
      const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:65,shadows:'off',reflections:'simple',pc:true,
        experimental:{ssao:false,volumetricSmoke:false,motionBlur:false,fog:false,directLighting:false,dynamicReflections:false,headlightSurfaces:false}})
      const w=await makeWorld(canvas,dash,null,{ios:mobile,android:false,tier:mobile?'compact':'standard'},gfx,'ultra')
      const r=w.renderer,gl=r.getContext(),render=r.render.bind(r)
      let ablate=false,mesh=null,seen=0,finite=false,errors=[]
      r.render=(scene,camera)=>{
        const found=[]
        if(scene?.isScene)scene.traverseVisible(o=>{if(o.name==='Orbital Descent · distant viaduct')found.push(o)})
        if(found.length){seen+=found.length;mesh=found[0];finite=mesh.material.defines.ORBITAL_FINITE===1}
        if(ablate)for(const o of found)o.visible=false
        try{return render(scene,camera)}finally{if(ablate)for(const o of found)o.visible=true}
      }
      try{
        let d=Date.now()+100000,s
        while((s=w.requestCityVisuals())!=='ready'){if(s==='failed'||Date.now()>d)throw Error('City preparation '+s);await new Promise(r=>setTimeout(r,15))}
        const city=new City(23223,31,'sport'),gate=climbByIndex(14)
        city.time=22;city.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
        function frame(disabled,rear){
          ablate=disabled;seen=0;city.lookBack=rear;w.draw(city,false,'bonnet',0,0,false)
          const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          const q=w.report();errors.push(gl.getError());return {bytes,draws:q.draws,triangles:q.triangles,textures:q.textures,seen,finite}
        }
        const cases=[];let owner
        for(const station of [30,385,1200,2370]){
          if(!city.travel(gate.id,0,ridgePoint(gate,crest-station,0)))throw Error('Native pose '+station)
          for(const rear of [false,true]){
            for(let i=0;i<4;i++)frame(false,rear)
            const full=frame(false,rear),off=frame(true,rear),repeat=frame(false,rear)
            if(!owner)owner=mesh
            let changed=0,noise=0,signature=2166136261
            for(let i=0;i<full.bytes.length;i+=4){signature=Math.imul(signature^full.bytes[i],16777619)>>>0;if(Math.max(...[0,1,2].map(j=>Math.abs(full.bytes[i+j]-off.bytes[i+j])))>=3)changed++;if(Math.max(...[0,1,2].map(j=>Math.abs(full.bytes[i+j]-repeat.bytes[i+j])))>=3)noise++}
            cases.push({station,rear,finite:full.finite,seen:full.seen,reused:mesh===owner,changed,noise,signature,drawDelta:full.draws-off.draws,triangleDelta:full.triangles-off.triangles,textures:[full.textures,off.textures]})
          }
        }
        const next=climbByIndex(0)
        if(!city.travel(next.id,0,ridgePoint(next,crest-385,0)))throw Error('Switch away')
        const other=frame(false,false)
        rows.push({mobile,cases,otherSeen:other.seen,freed:owner?.parent===null,errors})
      }finally{r.render=render;w.dispose();canvas.remove();dash.remove()}
    }
    return rows
  })
  console.log(JSON.stringify(results));assert.deepEqual(errors,[])
  for(const row of results){
    assert.equal(row.otherSeen,0);assert(row.freed);assert(row.errors.every(e=>e===0))
    for(const c of row.cases){assert(c.finite&&c.seen>0&&c.reused,JSON.stringify(c));assert(c.drawDelta<=1&&c.drawDelta>=0);assert(c.triangleDelta<=3082&&c.triangleDelta>=0);assert.deepEqual(c.textures,[c.textures[0],c.textures[0]])}
    assert(row.cases.some(c=>c.changed>100&&c.changed>c.noise*5),'actual distant geometry should visibly enrich the City view')
    for(let i=0;i<row.cases.length;i+=2)assert.notEqual(row.cases[i].signature,row.cases[i+1].signature,'actual held rear mount changed frame')
  }
}finally{await browser?.close();await server.close()}
