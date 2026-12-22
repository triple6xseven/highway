// Optional live diagnostic, outside npm test. Real City + normal camera button and held V. The test plugin observes
// the final production camera pose; it changes no inputs, clocks or poses.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),outDir=root+'.local/rear-mount-build'
let observed=false
const observe='commitCityProjection(camera,w,h,offset)'
await build({root,base:'/',logLevel:'error',build:{outDir},plugins:[{
  name:'observe-first-rear-view-frame',transform(code,id){if(id===root+'src/city/view.js'){
    assert(code.includes(observe));observed=true;return code.replace(observe,observe+`;
    { const id=view+':'+!!g.lookBack,s=window.mountSamples;
      if(s.at(-1)?.id!==id){
        const forward=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
        const angle=Math.atan2(forward.x,-forward.z)-p.azimuth;
        s.push({id,dot:Math.cos(angle),exterior:hero.visible,dt});
      }
    }`)
  }}
}]})
assert(observed,'Camera probe was not installed');console.log('Bundle ready')
const server=await preview({root,base:'/',logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
let browser,p
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{window.mountSamples=[];Object.defineProperty(navigator,'onLine',{value:false});localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:31,quickMode:'solo',view:'close',handling:'pro',control:'touch',weather:'clear',quality:'eco',muted:true,smooth:true,cityCameraShake:false,graphics:{resolution:60,saver:true,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30'}}))})
  p=await ctx.newPage();const errors=[];p.setDefaultTimeout(90000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(m.type()==='error'&&/City scene setup failed|Shader Error|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text())})
  const tap=id=>p.locator('#'+id).tap(),read=id=>p.waitForFunction(id=>window.mountSamples.at(-1)?.id===id&&window.mountSamples.at(-1),id).then(h=>h.jsonValue())
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await p.waitForFunction(()=>window.highwayReport?.().phase==='drive'&&!!highwayReport().city)
  for(const name of ['close','bonnet','cockpit','driver','chase']){
    if(name!=='close')await tap('switchView')
    const seated=['bonnet','cockpit','driver'].includes(name),start=await read(name+':false')
    assert.equal(start.exterior,!seated)
    await p.keyboard.down('v');const back=await read(name+':true')
    await p.keyboard.up('v');const returned=await read(name+':false')
    console.log(name,{back:back.dot,returned:returned.dot,exterior:returned.exterior})
    assert(back.exterior&&back.dot<-.98,'first rear frame must look back, not orbit through the car')
    assert.equal(returned.exterior,!seated);assert(returned.dot>.98,'first frame after release must look forward')
  }
  assert.deepEqual(errors,[])
}catch(e){
  const state=await p?.evaluate(()=>({phase:window.highwayReport?.().phase,view:window.highwayReport?.().view,city:document.getElementById('city')?.textContent,busy:document.getElementById('city')?.disabled,notice:document.querySelector('#toast')?.textContent,samples:window.mountSamples})).catch(()=>null)
  console.error('Camera UI state:',state);throw e
}finally{await browser?.close();await server.close()}
