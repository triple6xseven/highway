// Exact full frames from the real Home → Highway path, with the original
// untrimmed Three grid temporarily restored. This measures draw work, not FPS.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/sea-live-vite',logLevel:'error',
  plugins:[{name:'observe-highway-sea',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/main.js'))return code+'\nwindow.readWaves=()=>({world,race,phase,saved});'
  }}],server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'high',quickMode:'solo',muted:true,
      view:'chase',smooth:true,graphics:{adaptiveQuality:false,aa:'auto',resolution:80}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000);p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function sample(name,view,rear=false,abyss=false){
    const row=await p.evaluate(async({view,rear,abyss})=>{
      const {PlaneGeometry}=await import('/node_modules/three/build/three.module.js')
      const {world,race,phase,saved}=window.readWaves(),r=world.renderer,gl=r.getContext()
      const draw=()=>world.draw(race,phase==='menu',view,0,0,true,abyss,false,rear,saved.dashboard)
      draw();draw()
      const grid=new PlaneGeometry(930,500,130,100).rotateX(-Math.PI/2)
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,render=r.render
      let waves,full=false,count
      r.render=function(scene,camera){
        if(!waves)scene.traverse(o=>{if(o.material?.vertexShader?.includes('p.z-=204.'))waves=o})
        if(!waves||!camera.isPerspectiveCamera)return render.call(this,scene,camera)
        const geometry=waves.geometry
        count=geometry.drawRange.count
        if(full)waves.geometry=grid
        try{return render.call(this,scene,camera)}finally{waves.geometry=geometry}
      }
      const capture=all=>{
        full=all;draw()
        const data=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
        return {data,tris:world.report().triangles}
      }
      try{
        const a=capture(true),b=capture(false),c=capture(true)
        let changed=0,repeat=0,lit=0
        for(let i=0;i<a.data.length;i+=4){
          if(a.data[i]||a.data[i+1]||a.data[i+2])lit++
          for(let j=0;j<4;j++)if(a.data[i+j]!==b.data[i+j]){changed++;break}
          for(let j=0;j<4;j++)if(a.data[i+j]!==c.data[i+j]){repeat++;break}
        }
        return {w,h,lit,changed,repeat,triangles:[a.tris,b.tris,c.tris],seaSkipped:(78000-count)/3,glError:gl.getError()}
      }finally{r.render=render;grid.dispose()}
    },{view,rear,abyss})
    console.log(name,JSON.stringify(row));assert(row.lit>10000);assert.equal(row.glError,0)
    assert.equal(row.changed,0,name);assert.equal(row.repeat,0,name+' A/A');assert.equal(row.triangles[0]-row.triangles[1],row.seaSkipped)
  }
  await sample('Home','chase')
  await p.locator('#arcade').tap();await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().arcade)
  await sample('Highway chase','chase');await sample('Highway rear','chase',true);await sample('Highway driver underwater','driver',false,true)
  await p.setViewportSize({width:414,height:896});await p.waitForFunction(()=>innerHeight>innerWidth)
  await sample('Highway portrait','chase')
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
