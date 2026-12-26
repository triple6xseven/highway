// Fixed real production City frames (no external traffic). Optional PNGs.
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
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'headlight'
    ?r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{display:block;width:720px;height:332px}</style>'}):r.continue())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'headlight')
  const rows=await page.evaluate(async photos=>{
    const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
    const out=[]
    for(const mobile of [false,true]){
      const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:80,shadows:'off',reflections:'simple',pc:true,
        experimental:{ssao:false,volumetricSmoke:false,motionBlur:false,fog:false,directLighting:false,headlightSurfaces:true}})
      const w=await makeWorld(canvas,dash,null,{ios:mobile,android:false,tier:mobile?'compact':'standard'},gfx,'ultra')
      const r=w.renderer,gl=r.getContext(),render=r.render.bind(r)
      let off=false,paths=[],view='chase'
      r.render=(scene,camera)=>{
        const owners=new Set()
        if(scene?.isScene)scene.traverseVisible(o=>{
          const m=o.material,u=m?.uniforms
          if(m?.fragmentShader?.includes('headlightSurface(')&&u?.pcHeadlampFrame){
            owners.add(u.pcHeadlampFrame)
            const label=m.fragmentShader.includes('hasDistrictFinish')?'road':'facade'
            if(!paths.includes(label))paths.push(label)
          }
        })
        const rest=off?[...owners].map(o=>[o,o.value.w]):[]
        for(const [o] of rest)o.value.w=0
        try{return render(scene,camera)}finally{for(const [o,v] of rest)o.value.w=v}
      }
      try{
        let d=Date.now()+100000,s
        while((s=w.requestCityVisuals())!=='ready'){if(s==='failed'||Date.now()>d)throw Error('City preparation '+s);await new Promise(r=>setTimeout(r,15))}
        const g=new City(23223,0,'sport')
        const variants=[]
        function frame(disabled){
          off=disabled;w.draw(g,false,view,0,0,false)
          const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
          const q=w.report()
          return {data,cost:[q.draws,q.triangles,q.textures],power:q.pcHeadlampPower,error:gl.getError()}
        }
        function png(data){
          const c=document.createElement('canvas'),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;c.width=W;c.height=H
          const ctx=c.getContext('2d'),img=ctx.createImageData(W,H)
          for(let y=0;y<H;y++)img.data.set(data.subarray(y*W*4,(y+1)*W*4),(H-y-1)*W*4)
          ctx.putImageData(img,0,0);return c.toDataURL('image/png').split(',')[1]
        }
        for(const [id,x,z,azimuth,shot] of [['glass',-490,153,0,'chase'],['glass',-490,153,Math.PI/2,'bonnet'],['opal',-840,60,Math.PI,'bonnet'],['opal',-840,32,Math.PI/2,'bonnet']]){
          view=shot
          if(!g.travel(id,0,{x,z,azimuth}))throw Error('route')
          g.time=22;g.player.v=0
          g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          for(let i=0;i<5;i++)w.draw(g,false,view,0,0,false)
          const a=frame(true),b=frame(false),repeat=frame(true)
          let changed=0,strong=0,peak=0,restore=0,restoreStrong=0,restoreMax=0
          for(let i=0;i<a.data.length;i+=4){
            const d=Math.max(...[0,1,2].map(j=>Math.abs(a.data[i+j]-b.data[i+j])))
            changed+=d>0;strong+=d>=3;peak=Math.max(peak,d);const rd=Math.max(...[0,1,2].map(j=>Math.abs(a.data[i+j]-repeat.data[i+j])))
            restore+=rd>0;restoreStrong+=rd>=3;restoreMax=Math.max(restoreMax,rd)
          }
          variants.push({id,shot,azimuth,changed,strong,peak,restore,restoreStrong,restoreMax,costs:[a.cost,b.cost],power:b.power,errors:[a.error,b.error,repeat.error],pixels:a.data.length/4,shots:photos?[png(a.data),png(b.data)]:null})
        }
        gfx.experimental.headlightSurfaces=false;w.setQuality('ultra',true);const disabled=frame(false)
        out.push({mobile,paths,variants,disabledPower:disabled.power})
      }finally{r.render=render;w.dispose();canvas.remove();dash.remove()}
    }
    return out
  },!!process.env.PC_HEADLIGHT_PHOTOS)
  for(const row of rows)for(const [j,v] of row.variants.entries())if(v.shots){for(const [i,shot] of v.shots.entries())await writeFile(process.env.PC_HEADLIGHT_PHOTOS+'-'+(row.mobile?'compact':'desktop')+'-'+j+'-'+i+'.png',Buffer.from(shot,'base64'));delete v.shots}
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  for(const row of rows){
    assert(row.paths.includes('road')&&row.paths.includes('facade'))
    assert.equal(row.disabledPower,0)
    for(const v of row.variants){assert.equal(v.power,1);assert(v.strong>300,'visible real City surfaces');assert(v.restoreStrong<=40&&v.restoreStrong<v.strong*.01,'repeat jitter bounded relative to visible change');assert.deepEqual(v.costs[0],v.costs[1]);assert.deepEqual(v.errors,[0,0,0])}
  }
}finally{await browser?.close();await server.close()}
