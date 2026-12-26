// Build first. This gate intentionally disables WebGL: all measured nodes
// and real settings/editor actions use the production DOM, not game FPS.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--disable-webgl','--disable-3d-apis']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const p=await browser.newPage({...phone,deviceScaleFactor:1,serviceWorkers:'block'})
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await p.routeWebSocket('**/*',s=>s.close())
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({muted:true,control:'touch'}))
  })
  await p.goto(url)
  // Geometry, not pointer admission: separate live gate uses native touch.
  const click=id=>p.locator('#'+id).evaluate(el=>el.click())
  const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
  await click('settings');await click('viewTab')
  let checks=0
  for(const [width,height] of [[896,414],[667,375],[390,844]]){
    await p.setViewportSize({width,height})
    const baseline={}
    for(const n of [100,80,85,90,95,105,110]){
      await p.locator('#interfaceScale').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))},n)
      await click('arrangeViewHud')
      for(const layer of ['city-pass','downhill','city','highway']){
        await click('hudLayoutLayer')
        await p.locator('#hudLayerOptions [data-layer="'+layer+'"]').evaluate(el=>el.click())
        await settle()
        const conflicts=await p.evaluate(()=>{
          const items=[...document.querySelectorAll('#hud [data-layout-item],#layoutBar')].map(e=>[e,e.getBoundingClientRect()]).filter(([e,b])=>b.width&&b.height&&getComputedStyle(e).visibility==='visible')
          const set=[]
          for(let i=0;i<items.length;i++){
            const [e,b]=items[i]
            if(!e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))set.push(e.id+':blocked')
            for(const [a,r] of items.slice(i+1)){
              if(a.contains(e)||e.contains(a))continue
              if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>.8&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>.8)set.push([e.id,a.id].sort().join(':'))
            }
          }
          return set
        })
        if(n===100)baseline[layer]=new Set(conflicts)
        else assert.deepEqual(conflicts.filter(x=>!baseline[layer].has(x)),[],JSON.stringify({width,height,n,layer,conflicts}))
        checks++
      }
      await p.locator('#layoutBar button').filter({hasText:/^Cancel$/}).evaluate(el=>el.click())
    }
  }
  console.log(checks+' production HUD previews; no added overlaps or blocked centers over each 100% reference.')
}finally{await browser?.close();await server.close()}
