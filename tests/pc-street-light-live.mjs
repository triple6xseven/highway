// Fixed actual City frames. Isolate only lamp scattering in the existing
// atmosphere shader; all geometry, sky, camera and other fog remain unchanged.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:720,height:332},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'street-air'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{display:block;width:720px;height:332px}</style>'}):r.continue())
    await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'street-air')
    const result=await page.evaluate(async()=>{
      const [{makeWorld},{City},{normalizeGraphics},{sites},{wrap}]=await Promise.all([
        import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js'),import('/src/city/street-plan.js'),import('/src/city/atlas.js')])
      const rows=[]
      for(const mobile of [false,true]){
        const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
        const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:80,shadows:'off',reflections:'simple',pc:true,experimental:{ssao:false,volumetricSmoke:false,motionBlur:false}})
        const w=await makeWorld(canvas,dash,null,{ios:mobile,android:false,tier:mobile?'compact':'standard'},gfx,'ultra')
        const r=w.renderer,gl=r.getContext(),render=r.render.bind(r)
        let ablate=false,lights=[]
        r.render=(scene,camera)=>{
          let pool
          if(scene?.isScene)scene.traverseVisible(o=>{if(o.name==='PC atmospheric scattering')pool=o.material.uniforms.streetLights.value})
          if(pool){
            lights=pool.filter(x=>x.w>0).map(x=>x.toArray())
            if(ablate){
              const old=pool.map(x=>x.w)
              pool.forEach(x=>x.w=0)
              try{return render(scene,camera)}finally{pool.forEach((v,i)=>v.w=old[i])}
            }
          }
          return render(scene,camera)
        }
        try{
          let state,deadline=Date.now()+100000
          while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
          const g=new City(23223,0,'sport')
          if(!g.travel('glass',0,{x:-490,z:172,azimuth:0}))throw Error('City fixture')
          // Keep the frame deterministic so the only changed pixels are
          // from a real, submitted bulb's light in the existing mist.
          g.time=22;g.player.v=0
          g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          for(let i=0;i<5;i++)w.draw(g,false,'chase',0,0,false)
          function frame(off){
            ablate=off;lights=[];w.draw(g,false,'chase',0,0,false)
            const p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
            gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
            const {draws,triangles,textures}=w.report()
            return {p,lights,draws,triangles,textures,error:gl.getError()}
          }
          const a=frame(true),b=frame(false),repeat=frame(true)
          let changed=0,strong=0,peak=0,repeatPixels=0
          for(let i=0;i<a.p.length;i+=4){
            const d=Math.max(...[0,1,2].map(j=>Math.abs(a.p[i+j]-b.p[i+j])))
            changed+=d>0;strong+=d>=3;peak=Math.max(peak,d)
            repeatPixels+=[0,1,2].some(j=>a.p[i+j]!==repeat.p[i+j])
          }
          const matches=([x,y,z])=>sites.find(o=>o.kind==='lamp'&&Math.abs(wrap(x-o.x-o.sn*1.4))<.001&&Math.abs(wrap(z-o.z-o.cs*1.4))<.001&&Math.abs(y-o.y-4.8)<.001)
          const matched=b.lights.map(v=>!!matches(v))
          const first=matches(b.lights[0]??[0,0,0])
          if(first)g.streets.knock(first,g.time,20,0,false)
          const broken=frame(false)
          const removed=!!first&&broken.lights.every(v=>matches(v)?.id!==first.id)
          gfx.experimental.lampScattering=false;w.setQuality('ultra',true)
          const lampsOff=frame(false),fogRemains=w.report().pcExperimental.fog
          gfx.experimental.fog=false;w.setQuality('ultra',true)
          const fogOff=frame(false)
          const cost=x=>[x.draws,x.triangles,x.textures]
          rows.push({mobile,pixels:a.p.length/4,lights:b.lights,matched,removed,lampsOff:lampsOff.lights.length,fogRemains,fogOff:fogOff.lights.length,changed,strong,peak,repeatPixels,costs:[cost(a),cost(b)],errors:[a.error,b.error,repeat.error,broken.error,lampsOff.error,fogOff.error]})
        }finally{r.render=render;w.dispose();canvas.remove();dash.remove()}
      }
      return rows
    })
    console.log(JSON.stringify(result))
    assert.deepEqual(errors,[])
    for(const row of result){
      assert(row.lights.length>0&&row.lights.length<=3)
      assert(row.matched.every(Boolean));assert(row.removed);assert.equal(row.lampsOff,0);assert(row.fogRemains);assert.equal(row.fogOff,0)
      assert(row.changed>100&&row.strong>20&&row.peak>=3)
      assert(row.repeatPixels<=12,"small unrelated temporal variation")
      assert.deepEqual(row.costs[0],row.costs[1])
      assert(row.errors.every(e=>e===0))
    }
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
