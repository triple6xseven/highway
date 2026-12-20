// npm run build, then node tests/basilica-boundary-crossing.mjs
// Optional --baseline=/built/earlier/checkout --receipts=/tmp/crossing-qa
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const flag=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.split('=').slice(1).join('=')
const current=fileURLToPath(new URL('../',import.meta.url))
const baseline=flag('baseline'),receipts=flag('receipts')
if(receipts)await mkdir(receipts,{recursive:true})
const builds=[...(baseline?[['baseline',resolve(baseline)]]:[]),['candidate',current]]
const browser=await chromium.launch(process.platform==='win32'?
  {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
try{
  for(const [name,root] of builds){
    const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
    const [url]=server.resolvedUrls.local,origin=new URL(url).origin
    try{
      for(const dir of [-1,1]){
        const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
        const context=await browser.newContext({...phone,viewport:{width:896,height:414},
          deviceScaleFactor:1,serviceWorkers:'block'})
        try{
          await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
          await context.routeWebSocket('**/*',s=>s.close())
          const fixture={x:dir>0?393:568,z:243,azimuth:dir*Math.PI/2,altitude:0,spot:'keep',ridge:0,climb:0}
          await context.addInitScript(cityPark=>{
            Object.defineProperty(navigator,'onLine',{value:false})
            Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
            Object.defineProperty(navigator,'standalone',{value:true})
            localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
              muted:true,view:'chase',control:'touch',handling:'sport',weather:'clear',variant:0,cityPark,
              cityChallenges:false}))
          },fixture)
          const page=await context.newPage()
          const errors=[]
          page.setDefaultTimeout(75000)
          page.on('pageerror',err=>errors.push(err.message))
          page.on('console',message=>{
            if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
          })
          await page.goto(url)
          await page.waitForFunction(()=>window.highwayReport?.().draws>0)
          await page.locator('#city').tap()
          await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city&&highwayReport().triangles>1000)
          const before=await page.evaluate(()=>{
            const r=highwayReport()
            return {x:r.city.x,z:r.city.z,hits:r.hits,ticks:r.ticks,draws:r.draws,triangles:r.triangles}
          })
          assert(Math.abs(before.x-fixture.x)+Math.abs(before.z-fixture.z)<.15,
            'Use the actual saved-park City entry')
          if(receipts)await page.screenshot({path:resolve(receipts,name+'-'+(dir>0?'east':'west')+'.jpg'),type:'jpeg',quality:90})
          const gas=await page.locator('#gas').boundingBox()
          assert(gas&&gas.width>0&&gas.height>0)
          const touch=await context.newCDPSession(page)
          await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]})
          let after
          try{
            const stopped=await page.waitForFunction(({before,dir})=>{
              const r=highwayReport(),advance=(r.city.x-before.x)*dir
              if(r.hits===before.hits&&advance<150&&r.ticks-before.ticks<1700&&!r.lost)return false
              return {advance,z:r.city.z,hits:r.hits-before.hits,speed:r.speed,ticks:r.ticks-before.ticks,lost:r.lost}
            },{before,dir})
            after=await stopped.jsonValue()
          }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
          if(name==='baseline'){
            assert.equal(after.hits,1,'Stock statue base must still reproduce the problem')
            assert(after.advance>50&&after.advance<90)
          }else{
            assert.equal(after.hits,0)
            assert(after.advance>=150&&after.speed>40,'Clear both relocated pairs at speed')
            assert(Math.abs(after.z-fixture.z)<.45,'Touch run stays in the same lane')
          }
          assert(!after.lost)
          assert.deepEqual(errors,[])
          console.log(JSON.stringify({name,direction:dir>0?'east':'west',before,after,errors}))
        }finally{await context.close()}
      }
    }finally{await server.close()}
  }
}finally{await browser.close()}
