// node tests/city-hud-coast.mjs
// Enter Solo City through the real menu. Freeze only the sample state
// during the measured HUD calls, so browser frame rate doesn't affect
// the duplicate-work count. No production instrumentation is shipped.
import assert from 'node:assert/strict'
import {swipeLock} from './lock-gesture.js'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await context.route('**/src/main.js*',async request=>{
    const response=await request.fetch()
    await request.fulfill({response,body:(await response.text())+`
      window.measureCityCoast=()=>{
        if(!playing()||!race.city)throw new Error('Expected real City drive')
        const p=race.player,initial=p.tank,style=meter.style
        const descriptor=Object.getOwnPropertyDescriptor(Node.prototype,'textContent')
        let ops
        const fill=()=>style.transform
        const percent=()=>descriptor.get.call(amount)
        Object.defineProperty(meter,'style',{configurable:true,value:new Proxy(style,{set(target,key,value){
          if(key==='transform')ops.transforms++
          target[key]=value
          return true
        }})})
        Object.defineProperty(amount,'textContent',{configurable:true,get(){
          ops.reads++
          return percent()
        },set(value){
          ops.writes++
          descriptor.set.call(this,value)
        }})
        const batch=(tank,frames)=>{
          ops={transforms:0,reads:0,writes:0}
          p.tank=tank
          for(let n=0;n<frames;n++)hud()
          return {...ops,fill:fill(),text:percent()}
        }
        try{
          batch(1,1)
          const coast=batch(1,120)
          const changed=batch(.751,1)
          const samePercent=batch(.752,1)
          const steady=batch(.752,120)
          return {coast,changed,samePercent,steady}
        }finally{
          delete meter.style
          delete amount.textContent
          p.tank=initial
          hud()
        }
      };
    `})
  })
  await context.addInitScript(()=>{
    // This checks HUD work and real touch gestures, not whether software
    // WebGL delivers frames fast enough on CI. The separate pressure
    // browser check supplies deliberately slow callbacks to test auto-pause.
    const realFrame=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>realFrame(t=>{
      if(stamp!==t){stamp=t;now+=1000/60}
      callback(now)
    })
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({hudVisibility:{autoDrive:true},quickMode:'solo',quality:'eco',muted:true,
      control:'touch',graphics:{target:'30',resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#city').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const compared=await page.evaluate(()=>measureCityCoast())
  console.log(JSON.stringify(compared))
  assert.deepEqual(compared.coast,{transforms:0,reads:0,writes:0,fill:'scaleX(1)',text:'100'})
  assert.equal(compared.changed.transforms,1)
  assert.equal(compared.changed.writes,1)
  assert.equal(compared.changed.fill,'scaleX(0.751)')
  assert.equal(compared.changed.text,'75')
  assert.deepEqual(compared.samePercent,{transforms:1,reads:0,writes:0,fill:'scaleX(0.752)',text:'75'})
  assert.deepEqual(compared.steady,{transforms:0,reads:0,writes:0,fill:'scaleX(0.752)',text:'75'})
  await swipeLock(page,{edge:true})
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
