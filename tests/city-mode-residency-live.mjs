// Build both exact source trees first. The route and all transitions use the
// shipping City/Pause/Home/Arcade/Summit buttons; no injected gameplay hooks.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const baseline=process.env.HIGHWAY_TEST_BASE
const candidate=process.env.HIGHWAY_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url))
const arms=baseline?[['base',baseline],['candidate',candidate]]:[['candidate',candidate]]
const browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:{
  executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']
})
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
try{
  for(const [arm,root] of arms){
    const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
    const [url]=server.resolvedUrls.local,origin=new URL(url).origin
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort())
      await ctx.routeWebSocket('**/*',s=>s.close())
      await ctx.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'standalone',{value:true})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',view:'chase',control:'touch',
          muted:true,graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low'}}))
        localStorage.setItem('highway.city.explore1','canyon|ridge1|ridge2|ridge3|ridge4|ridge5|ridge6|ridge7')
      })
      const page=await ctx.newPage(),errors=[]
      page.setDefaultTimeout(75000)
      page.on('pageerror',e=>errors.push(e.message))
      const tap=id=>page.locator('#'+id).tap()
      const wait=(f,a)=>page.waitForFunction(f,a,{polling:90})
      const sample=label=>page.evaluate(label=>{
        const r=highwayReport(),b=r.cityStream
        return {label,phase:r.phase,arcade:r.arcade,city:r.city?.pass??!!r.city,draws:r.draws,lost:r.lost,geometries:r.geometries,
          cityResident:r.cityResident,liveBytes:b.liveBytes,spareBytes:b.spareBytes,staticBytes:b.staticBytes,uploadedBytes:b.uploadedBytes,
          cold:b.cold,passBuilt:r.passStream?.built,passResident:r.passStream?.resident}
      },label)
      const print=x=>console.log(JSON.stringify({arm,...x}))
      async function home(){
        await tap('pause')
        await tap('home')
        await wait(()=>highwayReport().phase==='menu')
      }
      async function city(){
        await tap('city')
        await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0&&!r.lost})
      }
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await wait(()=>window.highwayReport?.().draws>0)
      await city()
      const first=await sample('City street draw');print(first)
      assert(first.cityResident>0&&first.liveBytes>1024&&first.staticBytes>first.liveBytes)
      await home()
      const menu=await sample('Home grace');print(menu)
      assert.equal(menu.cityResident,first.cityResident,'Quick Home keeps City tiles until a real mode switch')
      await city()
      const quick=await sample('Quick City re-entry');print(quick)
      assert.equal(quick.uploadedBytes,first.uploadedBytes,'No tile re-upload for a quick visit to Home')
      await home()
      await tap('arcade')
      await wait(()=>{const r=highwayReport();return r.phase==='drive'&&r.arcade&&r.ticks>5&&!r.lost})
      const arcade=await sample('Arcade after City');print(arcade)
      assert.equal(arcade.staticBytes,first.staticBytes)
      assert.equal(arcade.uploadedBytes,first.uploadedBytes)
      if(arm==='candidate')assert.deepEqual([arcade.cityResident,arcade.liveBytes,arcade.spareBytes],[0,0,0])
      else assert.deepEqual([arcade.cityResident,arcade.liveBytes],[first.cityResident,first.liveBytes])
      await home()
      await city()
      const returned=await sample('City re-entry after Arcade');print(returned)
      assert.equal(returned.staticBytes,first.staticBytes)
      assert.equal(returned.cityResident,first.cityResident)
      assert.equal(returned.liveBytes,first.liveBytes)
      if(arm==='candidate')assert.equal(returned.uploadedBytes,first.uploadedBytes*2)
      else assert.equal(returned.uploadedBytes,first.uploadedBytes)
      await tap('cityStop')
      await tap('passView')
      await page.locator('#passList button').filter({hasText:'Foxfire Steps'}).tap()
      await tap('passSummit')
      await wait(()=>{
        const r=highwayReport();return r.phase==='drive'&&r.city?.pass==='Foxfire Steps'&&!r.city.map&&r.passStream?.resident>0&&!r.lost
      })
      const ridge=await sample('Connected Foxfire entry');print(ridge)
      assert(ridge.cityResident>0&&ridge.liveBytes>1024)
      assert(ridge.passResident>0)
      if(arm==='candidate')await wait(()=>highwayReport().cityResident===0)
      else await page.waitForTimeout(3800)
      const later=await sample('Committed Foxfire ridge');print(later)
      assert.equal(later.city,'Foxfire Steps')
      assert(later.draws>0&&later.passResident>0&&!later.lost)
      assert.equal(later.uploadedBytes,ridge.uploadedBytes,'Hidden town must never re-upload its City blocks')
      if(arm==='candidate')assert.deepEqual([later.cityResident,later.liveBytes,later.spareBytes],[0,0,0])
      else assert.deepEqual([later.cityResident,later.liveBytes],[ridge.cityResident,ridge.liveBytes])
      assert.deepEqual(errors,[])
    }finally{await ctx.close();await server.close()}
  }
}finally{await browser.close()}
