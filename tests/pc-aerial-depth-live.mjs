// Fixed gameplay frames in the actual renderer: depth style off/on in
// landscape mobile-safe and desktop. No post-editing of the test pixels.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:720,height:332},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'aerial-depth'
      ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{display:block;width:720px;height:332px}</style>'}):r.continue())
    await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
    await page.goto(url+'aerial-depth')
    const result=await page.evaluate(async ({photos,perf})=>{
      const [{makeWorld},{Race},{Drift},{startPass},{City},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/race.js'),import('/src/drift.js'),import('/src/touge-run.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
      let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const rows=[]
      for(const mobile of [true,false]){
        const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
        const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:80,shadows:'off',reflections:'simple',pc:true,experimental:{ssao:false,volumetricSmoke:false,motionBlur:false}})
        const w=await makeWorld(canvas,dash,null,{ios:mobile,android:false,tier:mobile?'compact':'standard'},gfx,'ultra')
        const r=w.renderer,gl=r.getContext(),render=r.render.bind(r)
        let ablate=false,cityMode=false,air=null
        r.render=(scene,camera)=>{
          let pool
          const canopy=new Set()
          if(scene?.isScene)scene.traverseVisible(o=>{
            if(o.name==='PC atmospheric scattering')pool=o.material.uniforms
            if(o.material?.fragmentShader?.includes('pcCloudCanopy(')&&o.material.uniforms.pcAerialFx)
              canopy.add(o.material.uniforms.pcAerialFx)
          })
          const previous=ablate?[...canopy].map(q=>[q,q.value]):[]
          let old,sun
          if(pool){
            air={aerial:pool.aerial.value.toArray(),sun:pool.sunlight.value.toArray(),canopy:canopy.size,triangles:scene.children.find(o=>o.name==='PC atmospheric scattering')?.geometry.index.count/3}
            if(ablate){
              old=pool.aerial.value.x;sun=pool.sunlight.value.clone()
              pool.aerial.value.x=0
              if(!cityMode)pool.sunlight.value.set(0,0,0)
            }
          }
          for(const [q] of previous)q.value=0
          try{return render(scene,camera)}finally{
            for(const [q,v] of previous)q.value=v
            if(pool&&ablate){pool.aerial.value.x=old;pool.sunlight.value.copy(sun)}
          }
        }
        try{
          const highway=new Race(23223,0);highway.player.s=385;highway.player.v=24
          const dawn=new Drift(23223,0),night=new Drift(23223,0)
          if(!startPass(dawn,'practice',1,{index:3,preset:'sport'})||!startPass(night,'practice',1,{index:12,preset:'sport'}))throw Error('Downhill fixtures')
          dawn.player.s=385;dawn.player.v=22;night.player.s=511;night.player.v=22
          let state,deadline=Date.now()+100000
          while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
          const city=new City(23223,0,'sport')
          if(!city.travel('glass',0,{x:-480,z:220,azimuth:0}))throw Error('City fixture')
          const weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          const cases=mobile?[['highway',highway],['pearl-dawn',dawn],['lantern-rest',night],['city',city],['foggy-city',city]]:[['pearl-dawn',dawn],['city',city]]
          for(const [name,g] of cases){
            cityMode=!!g.city;g.time=22;g.weather=name==='foggy-city'?{...weather,fog:.48,dusk:.55}:{...weather}
            for(let i=0;i<5;i++)w.draw(g,false,'chase',0,0,false)
            function frame(off){
              ablate=off;air=null;w.draw(g,false,'chase',0,0,false)
              const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,p=new Uint8Array(W*H*4)
              gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p)
              const {draws,triangles,textures}=w.report()
              return {p,W,H,air,draws,triangles,textures,error:gl.getError()}
            }
            const a=frame(true),b=frame(false),repeat=frame(true)
            let changed=0,strong=0,peak=0,repeatPixels=0,nearStrong=0
            for(let i=0;i<a.p.length;i+=4){
              const d=Math.max(...[0,1,2].map(j=>Math.abs(a.p[i+j]-b.p[i+j])))
              changed+=d>0;strong+=d>=8;peak=Math.max(peak,d)
              const x=i/4%a.W,y=Math.floor(i/4/a.W)
              if(x>a.W*.42&&x<a.W*.58&&y<a.H*.24)nearStrong+=d>=8
              repeatPixels+=[0,1,2].some(j=>a.p[i+j]!==repeat.p[i+j])
            }
            function png({p,W,H}){
              const copy=document.createElement('canvas');copy.width=W;copy.height=H
              const c=copy.getContext('2d'),img=c.createImageData(W,H)
              for(let y=0;y<H;y++)img.data.set(p.subarray(y*W*4,(y+1)*W*4),(H-y-1)*W*4)
              c.putImageData(img,0,0);return copy.toDataURL('image/png').split(',')[1]
            }
            const cost=x=>[x.draws,x.triangles,x.textures]
            const times=perf&&mobile&&(name==='highway'||name==='city')?{off:[],on:[]}:null
            if(times){
              const probe=new Uint8Array(4)
              for(const off of [true,false,false,true,true,false,false,true]){
                ablate=off;const start=performance.now();w.draw(g,false,'chase',0,0,false)
                gl.finish();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,probe)
                times[off?'off':'on'].push(performance.now()-start)
              }
            }
            rows.push({mobile,name,times,pixels:a.p.length/4,air:b.air,changed,strong,peak,nearStrong,repeatPixels,costs:[cost(a),cost(b)],errors:[a.error,b.error,repeat.error],shots:photos?[png(a),png(b)]:null})
          }
        }finally{r.render=render;w.dispose();canvas.remove();dash.remove()}
      }
      return rows
    },{photos:!!process.env.PC_AIR_PHOTOS,perf:process.env.PC_AIR_PERF==='1'})
    if(process.env.PC_AIR_PHOTOS)await mkdir(process.env.PC_AIR_PHOTOS,{recursive:true})
    for(const row of result)if(row.shots){
      for(const [i,shot] of row.shots.entries())await writeFile(path.join(process.env.PC_AIR_PHOTOS,(row.mobile?'compact':'full')+'-'+row.name+'-'+i+'.png'),Buffer.from(shot,'base64'))
      delete row.shots
    }
    console.log(JSON.stringify(result))
    assert.deepEqual(errors,[])
    for(const row of result){
      assert(row.air?.aerial[0]===1,JSON.stringify(row));assert(row.air.canopy>0);assert(row.air.triangles===(row.mobile?3072:6144))
      assert(row.changed>row.pixels*.08&&row.strong>row.pixels*.035,JSON.stringify(row))
      assert(row.nearStrong<row.pixels*.003,JSON.stringify(row))
      assert.deepEqual(row.costs[0],row.costs[1])
      assert(row.errors.every(e=>e===0))
      if(row.name==='lantern-rest')assert(row.air.sun.every(x=>x===0))
      if(row.name==='highway'||row.name==='pearl-dawn')assert(row.air.sun[1]>.02)
      if(row.name==='foggy-city')assert(row.air.aerial[1]>.4)
    }
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close()}
