import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Test the actual garage and chase frames. This is pixel/dispatched-work
// evidence, not a graphics execution-time or physical-device benchmark.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const photos=process.argv.find(arg=>arg.startsWith('--photos='))?.slice(9)
const server=await createServer({root,cacheDir:root+'.local/hero-paint-vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen()
  const [url]=server.resolvedUrls.local
  const loopback='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[loopback,'--enable-gpu','--use-angle=d3d11']}:
    {args:[loopback,'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const errors=[]
  async function enter(device={viewport:{width:1280,height:720}}){
    const context=await browser.newContext({...device,deviceScaleFactor:1,serviceWorkers:'block'})
    await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    await context.route('**/src/main.js*',async r=>{
      const response=await r.fetch()
      await r.fulfill({response,body:(await response.text())+
        '\nwindow.paintTest={world:()=>world,race:()=>race,phase:()=>phase,showroom:()=>workshop.showroom,saved};\n'})
    })
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'high',muted:true,
        graphics:{adaptiveQuality:false,aa:'none',resolution:70},smooth:true}))
    })
    const page=await context.newPage()
    page.setDefaultTimeout(75000)
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text())){
      errors.push(m.text());console.error(m.text())
    }})
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    console.log('Ready:',device.userAgent?'mobile profile':'desktop')
    return {context,page}
  }
  async function sample(page,name,change=null){
    const {pictures,...info}=await page.evaluate(({change,takePhotos})=>{
      const w=paintTest.world(),g=paintTest.race(),garage=paintTest.phase()==='garage'
      const renderer=w.renderer,gl=renderer.getContext(),canvas=renderer.domElement
      if(change){
        paintTest.saved.graphics.effects=change.fx
        paintTest.saved.graphics.adaptiveQuality=!!change.pressure
        w.setQuality(change.quality,true)
        if(change.pressure)for(let i=0;i<100&&w.load<2;i++)w.adapt(.085,true)
      }
      const render=renderer.renderBufferDirect
      const frame=()=>w.draw(g,garage,'chase',0,0,true,false,garage,false,false,null,null,null,paintTest.showroom())
      // Establish the requested camera and resources, then hold time fixed.
      frame();frame()
      let hero,hooked=0
      const capture=(disable,photo)=>{
        hero=null
        renderer.renderBufferDirect=function(camera,scene,geometry,mat,object,...rest){
          const uniform=mat.uniforms?.paintDepth
          if(!object?.isInstancedMesh&&mat.defines?.SOLID_COAT){
            hero={enabled:uniform?.value??0,program:!!mat.defines.PAINT_DEPTH,vertices:geometry.attributes.position.count}
          }
          if(!uniform||object?.isInstancedMesh)return render.call(this,camera,scene,geometry,mat,object,...rest)
          hooked++
          const prior=uniform.value
          if(disable)uniform.value=0
          mat.uniformsNeedUpdate=true
          try{return render.call(this,camera,scene,geometry,mat,object,...rest)}finally{uniform.value=prior}
        }
        try{
          frame()
          const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          const {draws,triangles,loadLevel}=w.report()
          return {pixels,stats:{draws,triangles,loadLevel,hero},shot:photo?canvas.toDataURL():undefined}
        }finally{renderer.renderBufferDirect=render}
      }
      const before=capture(true,takePhotos),after=capture(false,takePhotos),repeat=capture(true,false)
      let changed=0,stability=0,peak=0,raised=0,lowered=0
      const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
      const bbox=[width,height,0,0]
      for(let i=0;i<before.pixels.length;i+=4){
        const a=before.pixels,b=after.pixels,c=repeat.pixels
        if(a[i]!==c[i]||a[i+1]!==c[i+1]||a[i+2]!==c[i+2]){stability++;continue}
        const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(delta<4)continue
        changed++
        const x=i/4%width,y=Math.floor(i/4/width)
        bbox[0]=Math.min(bbox[0],x);bbox[1]=Math.min(bbox[1],y)
        bbox[2]=Math.max(bbox[2],x);bbox[3]=Math.max(bbox[3],y)
        if(b[i]+b[i+1]+b[i+2]>a[i]+a[i+1]+a[i+2])raised++;else lowered++
        peak=Math.max(peak,delta)
      }
      return {before:before.stats,after:after.stats,changed,stability,peak,raised,lowered,bbox,width,height,
        hooked,error:gl.getError(),pictures:takePhotos?[before.shot,after.shot]:null}
    },{change,takePhotos:!!photos&&!change})
    if(pictures)for(const [i,picture] of pictures.entries()){
      await writeFile(join(photos,name+'-'+['before','after'][i]+'.png'),Buffer.from(picture.split(',')[1],'base64'))
    }
    assert.deepEqual(info.before,info.after,'Paint A/B changed render work: '+name)
    assert.equal(info.error,0,name)
    assert(info.after.hero,'Hero body was not drawn: '+name)
    assert(info.stability<info.width*info.height*.01,'Frozen reference drifted: '+name)
    console.log(name,JSON.stringify(info))
    return info
  }
  const desktop=await enter()
  try{
    const {page}=desktop
    await page.locator('#openGarage').click()
    console.log('Opened garage')
    await page.locator('#garageFinish').click()
    await page.locator('#paints button[aria-label="Pearl paint"]').click({timeout:15000})
    await page.locator('#garageBody').click()
    console.log('Comparing Pearl garage frames')
    const pearl=await sample(page,'garage-pearl')
    await page.locator('#garageFinish').click()
    await page.locator('#paints button[aria-label="Flare paint"]').click({timeout:15000})
    await page.locator('#stripes').click()
    await page.locator('#garageBody').click()
    const flare=await sample(page,'garage-flare-stripes')
    await page.locator('#select').click()
    await page.locator('#arcade').click()
    await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().view==='chase')
    await page.keyboard.down('w')
    try{await page.waitForFunction(()=>highwayReport().metres>8)}finally{await page.keyboard.up('w')}
    const chase=await sample(page,'drive-flare')
    for(const result of [pearl,flare,chase]){
      assert.equal(result.after.hero.enabled,1,'Desktop High should shape painted panels')
      assert(result.after.hero.program&&result.changed>700&&result.peak>=12,'The car changes must be visible at normal zoom')
    }
    for(const change of [{quality:'high',fx:'low'},{quality:'eco',fx:'auto'},{quality:'high',fx:'auto',pressure:true}]){
      const gated=await sample(page,change.pressure?'adaptive-pressure':change.quality+'-'+change.fx,change)
      if(change.pressure)assert(gated.after.loadLevel>=2)
      assert.equal(gated.after.hero.enabled,0,'Paint detail must sleep under the light budget')
      assert.equal(gated.changed,0)
    }
  }finally{await desktop.context.close()}

  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const mobile=await enter(phone)
  try{
    await mobile.page.locator('#openGarage').tap()
    await mobile.page.locator('#garageBody').tap()
    const result=await sample(mobile.page,'mobile-garage')
    assert.equal(result.after.hero.program,false,'Mobile must not compile the extra paint path')
    assert.equal(result.hooked,0)
    assert.equal(result.changed,0)
  }finally{await mobile.context.close()}
  assert.deepEqual(errors,[])
  console.log('Foreground garage/chase paint depth, desktop budget gates and excluded phone shader passed.')
}finally{
  await browser?.close()
  await server.close()
}
