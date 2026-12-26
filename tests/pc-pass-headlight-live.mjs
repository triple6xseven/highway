// Fixed actual road and connected-ridge frames. Headlight ablation only:
// same scene/camera, receiver program, material and draw list.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:720,height:332},deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[]
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'pass-headlight'
    ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{display:block;width:720px;height:332px}</style>'}):r.continue())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'pass-headlight')
  const rows=await page.evaluate(async ({photos,highwayOnly,basslineOnly,eclipseOnly})=>{
    const [{makeWorld},{City},{Drift},{startPass},{climbs,crest},{ridgePoint},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/drift.js'),import('/src/touge-run.js'),
      import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js')])
    const out=[]
    const weather=(wet=0)=>({rain:wet,wet,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2})
    for(const mobile of [false,true]){
      const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:65,shadows:'off',reflections:'simple',pc:true,
        experimental:{ssao:false,volumetricSmoke:false,motionBlur:false,fog:false,directLighting:false,headlightSurfaces:true,dynamicReflections:false}})
      const w=await makeWorld(canvas,dash,null,{ios:mobile,android:false,tier:mobile?'compact':'standard'},gfx,'ultra')
      const r=w.renderer,gl=r.getContext(),render=r.render.bind(r)
      let off=false,receivers=0,roads=0,bassReceivers=0,eclipseReceivers=0
      r.render=(scene,camera)=>{
        const owners=new Set()
        if(scene?.isScene)scene.traverseVisible(o=>{
          const m=o.material,u=m?.uniforms
          if(m?.fragmentShader?.includes('headlightSurface(')&&u?.pcHeadlampFrame){owners.add(u.pcHeadlampFrame);roads++}
          if(o.isMesh&&m?.customProgramCacheKey?.().includes('-pc-pass-headlight-v1')){
            receivers++;if(m.customProgramCacheKey().includes('-bassline-v5-ceramic-metal-architecture'))bassReceivers++
            if(m.customProgramCacheKey().includes('-eclipse-lift-v1'))eclipseReceivers++
          }
        })
        const rest=off?[...owners].map(o=>[o,o.value.w]):[]
        for(const [o] of rest)o.value.w=0
        try{return render(scene,camera)}finally{for(const [o,v] of rest)o.value.w=v}
      }
      try{
        function frame(g,disabled,view='bonnet'){
          off=disabled;receivers=roads=bassReceivers=eclipseReceivers=0;w.draw(g,false,view,0,0,false)
          const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
          const q=w.report()
          return {data,cost:[q.draws,q.triangles,q.textures],power:q.pcHeadlampPower,receivers,roads,bassReceivers,eclipseReceivers,error:gl.getError()}
        }
        function png(data){
          const c=document.createElement('canvas'),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;c.width=W;c.height=H
          const ctx=c.getContext('2d'),img=ctx.createImageData(W,H)
          for(let y=0;y<H;y++)img.data.set(data.subarray(y*W*4,(y+1)*W*4),(H-y-1)*W*4)
          ctx.putImageData(img,0,0);return c.toDataURL('image/png').split(',')[1]
        }
        function compare(g,id,photo=false){
          for(let i=0;i<5;i++)w.draw(g,false,'bonnet',0,0,false)
          const a=frame(g,true),b=frame(g,false),repeat=frame(g,true)
          let changed=0,strong=0,peak=0,jitter=0
          for(let i=0;i<a.data.length;i+=4){
            const d=Math.max(...[0,1,2].map(j=>Math.abs(a.data[i+j]-b.data[i+j])))
            changed+=d>0;strong+=d>=3;peak=Math.max(peak,d)
            jitter+=Math.max(...[0,1,2].map(j=>Math.abs(a.data[i+j]-repeat.data[i+j])))>=3
          }
          return {id,pixels:a.data.length/4,changed,strong,peak,jitter,costs:[a.cost,b.cost],power:b.power,receivers:b.receivers,roads:b.roads,bassReceivers:b.bassReceivers,eclipseReceivers:b.eclipseReceivers,errors:[a.error,b.error,repeat.error],shots:photos&&photo?[png(a.data),png(b.data)]:null}
        }
        const highway=new Drift(23223,31);highway.player.s=100;highway.time=22;highway.weather=weather()
        const variants=[compare(highway,'highway')]
        highway.player.s=2000;variants.push(compare(highway,'highway-submerged'))
        if(highwayOnly){out.push({mobile,variants,disabledPower:0,disabledReceivers:0});continue}
        for(const index of basslineOnly?[16]:eclipseOnly?[15]:[2,3,8,12,14,15,16]){
          const g=new Drift(23223,31)
          if(!startPass(g,'practice',1,{index}))throw Error('Standalone fixture '+index)
          g.player.s=385;g.time=21;g.weather=weather(index===12?.75:0)
          variants.push(compare(g,'standalone-'+index,index===2||index===12))
        }
        let d=Date.now()+100000,s
        while((s=w.requestCityVisuals())!=='ready'){if(s==='failed'||Date.now()>d)throw Error('City preparation '+s);await new Promise(r=>setTimeout(r,15))}
        const city=new City(23223,31,'sport')
        for(const gate of climbs){
          if(basslineOnly&&gate.index!==16||eclipseOnly&&gate.index!==15)continue
          if(!city.travel(gate.id,0,ridgePoint(gate,crest-385,0)))throw Error('Connected route '+gate.index)
          city.time=22;city.weather=weather()
          variants.push(compare(city,'connected-'+gate.index,gate.index===2||gate.index===8))
        }
        gfx.experimental.headlightSurfaces=false;w.setQuality('ultra',true);const disabled=frame(city,false)
        out.push({mobile,variants,disabledPower:disabled.power,disabledReceivers:disabled.receivers})
      }finally{r.render=render;w.dispose();canvas.remove();dash.remove()}
    }
    return out
  },{photos:!!process.env.PC_HEADLIGHT_PHOTOS,highwayOnly:process.argv.includes('--highway-only'),basslineOnly:process.argv.includes('--bassline-only'),eclipseOnly:process.argv.includes('--eclipse-only')})
  for(const row of rows)for(const v of row.variants)if(v.shots){for(const [i,shot] of v.shots.entries())await writeFile(process.env.PC_HEADLIGHT_PHOTOS+'-'+(row.mobile?'compact':'desktop')+'-'+v.id+'-'+i+'.png',Buffer.from(shot,'base64'));delete v.shots}
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const row of rows){
    assert.equal(row.disabledPower,0);assert.equal(row.disabledReceivers,0)
    for(const v of row.variants){
      assert.deepEqual(v.errors,[0,0,0]);assert.deepEqual(v.costs[0],v.costs[1],v.id)
      if(v.id==='standalone-14'||v.id==='connected-14'||v.id==='highway-submerged'){assert.equal(v.power,0);assert(v.strong<=v.jitter+10);continue}
      assert(v.power>0,v.id);assert(v.roads>0,v.id);assert(v.strong>300&&v.strong>v.jitter*5,v.id+' visible '+JSON.stringify(v))
      if(v.id!=='highway')assert(v.receivers>0,v.id)
      if(v.id==='connected-16'||v.id==='standalone-16')assert(v.bassReceivers>0,v.id+' retains its authored reactive shader')
      else assert.equal(v.bassReceivers,0,v.id)
      if(v.id==='connected-15'||v.id==='standalone-15')assert(v.eclipseReceivers>0,v.id+' retains dynamic emergence')
      else assert.equal(v.eclipseReceivers,0,v.id)
    }
  }
}finally{await browser?.close();await server.close()}
