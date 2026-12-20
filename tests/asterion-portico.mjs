import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Real City and map entry, then pause simulation within the same frame and
// draw the same streamed tiles twice with the old/new authored silhouette.
// No timing claims: software Chromium verifies pixels and dispatched work.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const photos=process.argv.find(a=>a.startsWith('--photos='))?.slice(9)
const mobile=process.argv.includes('--mobile')
const server=await createServer({root,cacheDir:root+'.local/portico-vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
function edit(source,from,to){
  assert(source.includes(from),'Missing fixture anchor: '+from)
  return source.replace(from,to)
}
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen()
  const [url]=server.resolvedUrls.local
  const loopback='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[loopback,'--enable-gpu','--use-angle=d3d11']}:
    {args:[loopback,'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...mobile&&phone,viewport:mobile?{width:896,height:414}:{width:960,height:540},
    deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'})
  await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  const patch=(glob,fn)=>context.route(glob,async r=>{
    const response=await r.fetch()
    await r.fulfill({response,body:fn(await response.text())})
  })
  await patch('**/src/main.js*',body=>body+'\nwindow.porticoProbe={world:()=>world,race:()=>race};')
  await patch('**/src/city/monuments.js*',body=>edit(body,'if(asterionPortico(m,b))return',
    'if(!window.porticoBakeLegacy&&asterionPortico(m,b))return'))
  await patch('**/src/city/blocks-view.js*',body=>{
    body=edit(body,'  for(const c of chunks){\n    mesh.glow=light.glow\n    mesh.brush=brush',
      '  const priorGlows=[]\n  const bake=c=>{')
    body=edit(body,'    // Include both programs in the menu\'s existing compile queue.',`
  }
  for(const c of chunks){
    mesh.glow=light.glow
    mesh.brush=brush
    bake(c)`)
    body=edit(body,'    const geometry=item.geometry',`
    if(c.z===180&&(c.x===-540||c.x===-420)){
      window.porticoBakeLegacy=true
      // Only collect the two points present in baseline and not submitted
      // in the candidate. Every other light is shared by the same scene.
      mesh.glow=(...r)=>{if(r[2]===161&&Math.abs(r[0]+480)===22)priorGlows.push(r)}
      mesh.brush=()=>{}
      try{bake(c)}finally{window.porticoBakeLegacy=false}
      const old=mesh.finish()
      item.userData.porticoOld={geometry:old,window:prepareTileWindow(old)}
    }
    const geometry=item.geometry`)
    return edit(body,'  const glow=light.finish()',`
  const glow=light.finish(),oldGlow=glow.geometry.clone()
  for(const [name,n] of [['position',3],['tint',3],['extent',1]]){
    const attr=oldGlow.attributes[name],data=new attr.array.constructor(attr.array.length+priorGlows.length*n)
    data.set(attr.array)
    for(const [i,[x,y,z,hex,extent]] of priorGlows.entries()){
      data.set(name==='position'?[x,y,z]:name==='tint'?[hex>>16,(hex>>8)&255,hex&255]:[extent],attr.array.length+i*n)
    }
    oldGlow.setAttribute(name,new T.BufferAttribute(data,n,attr.normalized))
  }
  const exactFrustum=new T.Frustum(),exactMatrix=new T.Matrix4()
  window.porticoGeometry=(object,mat,camera)=>{
    if(object===glow)return oldGlow
    const old=object.userData.porticoOld
    if(!old)return null
    exactFrustum.setFromProjectionMatrix(exactMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    drawWindow(old.geometry,old.window,object.position,exactFrustum,camera.position,mat.uniforms.reach.value)
    return old.geometry
  }`)
  })
  await context.addInitScript(mobile=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:mobile?'eco':'high',
      weather:'clear',muted:true,smooth:true,control:mobile?'touch':'keyboard',graphics:{adaptiveQuality:false,aa:'none',resolution:70}}))
  },mobile)
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#city').click()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  console.log('City ready')
  await page.locator('#cityStop').click()
  await page.locator('#districtGrid [data-zone="3"]').click()
  await page.locator('#mapSites [data-spot="drift"]').click()
  await page.locator('#travelSpot').click()
  await page.waitForFunction(()=>porticoProbe.race().lastStop==='drift'&&!highwayReport().city?.map)
  console.log('Temple Drift approach ready')
  if(!mobile){
    await page.keyboard.down('w')
    try{await page.waitForFunction(()=>porticoProbe.race().player.z<206)}finally{await page.keyboard.up('w')}
  }
  for(const [name,z,angle] of [['approach',198,0],['return',114,Math.PI]]){
    const {pictures,...info}=await page.evaluate(({z,angle,paint})=>{
      const w=porticoProbe.world(),g=porticoProbe.race(),r=w.renderer,gl=r.getContext()
      g.travel('drift',0,{x:-480,z,azimuth:angle})
      const draw=()=>w.draw(g,false,'chase',0,0,true)
      draw();draw()
      const render=r.render
      let switched=0
      const a=[]
      for(const legacy of [true,false,true]){
        r.render=function(scene,camera){
          const restore=[]
          // Swap before Three projects the scene so baseline attributes
          // take the exact same upload path as any visible geometry.
          if(legacy)scene.traverseVisible(obj=>{
            const old=porticoGeometry(obj,obj.material,camera)
            if(!old)return
            if(!obj.isPoints)switched++
            restore.push([obj,obj.geometry])
            obj.geometry=old
          })
          try{return render.call(this,scene,camera)}finally{
            for(const [object,geometry] of restore)object.geometry=geometry
          }
        }
        try{
          draw()
          const {draws,triangles}=w.report(),p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
          a.push({draws,triangles,p,photo:paint&&a.length<2?r.domElement.toDataURL():null})
        }finally{r.render=render}
      }
      let changed=0,stability=0,left=0,right=0,peak=0
      const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
      for(let i=0;i<a[0].p.length;i+=4){
        const A=a[0].p,B=a[1].p,C=a[2].p
        if(A[i]!==C[i]||A[i+1]!==C[i+1]||A[i+2]!==C[i+2]){stability++;continue}
        const delta=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))
        if(delta<7)continue
        changed++;peak=Math.max(peak,delta)
        if(i/4%width<width*.5)left++;else right++
      }
      return {switched,width,height,left,right,changed,stability,peak,error:gl.getError(),
        before:[a[0].draws,a[0].triangles],after:[a[1].draws,a[1].triangles],pictures:a.map(q=>q.photo)}
    },{z,angle,paint:!!photos})
    for(let i=0;i<2&&photos;i++)await writeFile(join(photos,`${mobile?'mobile':'desktop'}-${name}-${i?'after':'before'}.png`),Buffer.from(pictures[i].split(',')[1],'base64'))
    console.log(name,JSON.stringify(info))
    assert(info.switched>=4,'Both portico tiles must be visible')
    assert.equal(info.error,0)
    assert.equal(info.before[0],info.after[0],'No additional draw calls')
    assert(info.after[1]<=info.before[1],'Do not add dispatched triangles')
    assert(info.stability<33,'Same frozen frame should be stable')
    assert(info.left>110&&info.right>110&&info.peak>=20,'Two legible wings in actual chase')
  }
  assert.deepEqual(errors,[])
  console.log('Temple Drift old/new City chase frames passed.')
}finally{
  await browser?.close()
  await server.close()
}
