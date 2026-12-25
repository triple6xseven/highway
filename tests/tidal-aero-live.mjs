// npm run build; CHROMIUM_EXECUTABLE=... node tests/tidal-aero-live.mjs [screenshot directory]
import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2];if(out)await mkdir(out,{recursive:true})
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    if(!localStorage.getItem('highway.afterglow.v1')){
      const tunes=[];tunes[32]={paint:0,rim:2,stripe:false,coat:0xefad36}
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:32,tunes,muted:true,music:false,smooth:true,quickMode:'solo',quality:'eco'}))
    }
    window.__THREE_DEVTOOLS__=new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail:s})=>{
      if(!s.isScene)return
      const prior=s.onAfterRender
      s.onAfterRender=function(r,scene,camera){
        prior.apply(this,arguments)
        const car=scene.children.find(c=>c.visible&&c.userData?.paint?.getHex()===0xefad36&&typeof c.userData.customize==='function')
        if(car)window.__tidalFrame={n:(window.__tidalFrame?.n??0)+1,kit:car.userData.kit,faces:car.children[0].children[0].geometry.index.count/3}
      }
    })
  })
  const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(45000)
  p.on('pageerror',err=>errors.push(String(err)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|WebGL context lost/i.test(m.text()))errors.push(m.text())})
  await p.goto(url);await p.waitForFunction(()=>window.__tidalFrame?.n>1)
  await p.locator('#openGarage').click();await p.locator('#garageBody').click()
  const ids=await p.locator('#bodyParts [role=group]').evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll('button')].map(b=>Number(b.dataset.part))))
  assert.deepEqual(ids,[[0,1,2,3,5,4],[0,1,2,3,4],[0,1,2,3,4],[0,1,2,3,5,4],[0,1,2,3,4,5]])
  assert.equal(await p.locator('#bodyParts [role=group] button:last-child.signaturePart').count(),5)
  const stock=await p.evaluate(()=>window.__tidalFrame.faces)
  async function fit(group,part,kit,extra,img){
    const row=p.locator('#bodyParts [role="group"][aria-label="'+group+'"]')
    const b=row.locator('[data-part="'+part+'"]')
    await b.click()
    await p.waitForFunction(([kit,faces])=>window.__tidalFrame?.kit===kit&&window.__tidalFrame?.faces===faces,[kit,stock+extra])
    assert.equal(await b.getAttribute('aria-pressed'),'true')
    if(out&&img)await p.screenshot({path:out+'/'+img+'.png'})
  }
  await fit('Front',5,0x40000,360);await fit('Front',0,0,0,'front-stock');await fit('Front',5,0x40000,360,'front-tideknife')
  await fit('Front',0,0,0);await fit('Rear',5,0x80000,448);await fit('Rear',0,0,0,'rear-stock')
  await fit('Rear',5,0x80000,448,'rear-pelagic');await fit('Front',5,0xc0000,808)
  await p.reload();await p.waitForFunction(()=>window.__tidalFrame?.kit===0xc0000)
  assert.equal(await p.evaluate(()=>window.__tidalFrame.faces),stock+808);assert.deepEqual(errors,[])
  console.log('RAMANCHIK: real garage GPU submissions +360/+448/+808 faces, both saved after reload; no JS/GL errors.')
}finally{await browser?.close();await server.close()}
