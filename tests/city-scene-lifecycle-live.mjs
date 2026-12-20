// Build with npm run build. All requests stay on the local preview. The
// injected module either throws after a slice or holds one real scene slice
// so the browser loses and restores its actual WebGL context mid-build.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=process.env.HIGHWAY_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url))
const enabled=process.argv[2]||'all'
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
let browser
try{
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  async function run(kind){
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    let injected=0
    await ctx.route('**/*',route=>{
      const asset=new URL(route.request().url())
      if(asset.origin!==origin)return route.abort('blockedbyclient')
      if(!/\/assets\/view-[^/]+\.js$/.test(asset.pathname)||asset.search)return route.continue()
      injected++
      const real=JSON.stringify(asset.pathname+'?real=1')
      const body=kind==='stage'? `
        export function * cityShellSteps(){
          globalThis.cityTestBuilds=(globalThis.cityTestBuilds||0)+1;
          yield;
          globalThis.cityTestThrows=(globalThis.cityTestThrows||0)+1;
          throw Error('local fixture: broken City stage');
        }
        export function * makeCityView(){}
      `: `
        import {cityShellSteps as shell} from ${real};
        export {makeCityView} from ${real};
        export function * cityShellSteps(...args){
          const stages=shell(...args),first=stages.next();
          globalThis.cityTestBuilds=(globalThis.cityTestBuilds||0)+1;
          if(first.done)return first.value;
          yield first.value;
          while(!globalThis.cityTestContinue)yield;
          return yield* stages;
        }
      `
      return route.fulfill({contentType:'text/javascript',body})
    })
    await ctx.routeWebSocket('**/*',socket=>socket.close())
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',control:'touch',
        muted:true,graphics:{saver:true}}))
      const getContext=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        const gl=getContext.call(this,type,...args)
        if(type==='webgl2'&&this.id==='canvas'&&gl)globalThis.testLossExtension=gl.getExtension('WEBGL_lose_context')
        return gl
      }
    })
    const page=await ctx.newPage(),errors=[]
    page.setDefaultTimeout(75000)
    page.on('pageerror',error=>errors.push(error.message))
    const el=id=>page.locator('#'+id)
    const wait=(fn)=>page.waitForFunction(fn,undefined,{polling:70})
    try{
      await page.goto(url)
      await wait(()=>window.highwayReport?.().draws>0)
      assert.equal(injected,0,'Cold menu must not fetch City')
      await el('city').tap()
      await wait(()=>window.cityTestBuilds===1)
      if(kind==='stage'){
        await wait(()=>window.cityTestThrows===1)
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const outcome=await page.evaluate(()=>({disabled:document.getElementById('city').disabled,
          caption:document.querySelector('#city span').textContent,notice:document.getElementById('notice').textContent,
          phase:highwayReport().phase,attempts:window.cityTestBuilds}))
        console.log(JSON.stringify({kind,outcome,errors,injected}))
        assert.equal(outcome.disabled,false)
        assert.match(outcome.notice,/City assets could not load/)
        assert.equal(outcome.phase,'menu')
        await el('city').tap()
        assert.equal(await page.evaluate(()=>window.cityTestBuilds),1)
        await el('arcade').tap()
        await wait(()=>highwayReport().phase==='drive'&&highwayReport().arcade&&highwayReport().ticks>5)
        assert.equal(await page.evaluate(()=>highwayReport().city),null)
      }else{
        // The real terrain generator has yielded once, but no City can launch
        // while this fixture holds the next CPU slice.
        assert.equal(await page.evaluate(()=>highwayReport().phase),'menu')
        assert.equal(await el('city').isDisabled(),true)
        assert(await page.evaluate(()=>!!window.testLossExtension))
        await page.evaluate(()=>window.testLossExtension.loseContext())
        await wait(()=>highwayReport().lost&&document.getElementById('city').disabled===false)
        assert.equal(await page.evaluate(()=>highwayReport().phase),'menu')
        await page.waitForTimeout(1000)
        await page.evaluate(()=>{window.cityTestContinue=true;window.testLossExtension.restoreContext()})
        await wait(()=>!highwayReport().lost)
        await el('city').tap()
        await wait(()=>highwayReport().phase==='drive'&&highwayReport().cityResident>0)
        const before=await page.evaluate(()=>highwayReport())
        await page.keyboard.down('ArrowUp')
        try{await wait(()=>highwayReport().metres>6&&highwayReport().speed>2)}
        finally{await page.keyboard.up('ArrowUp')}
        const after=await page.evaluate(()=>highwayReport())
        const attempts=await page.evaluate(()=>window.cityTestBuilds)
        console.log(JSON.stringify({kind,attempts,injected,before:{ticks:before.ticks,draws:before.draws},after:{
          ticks:after.ticks,meters:after.metres,resident:after.cityResident,draws:after.draws,lost:after.lost},errors}))
        assert.equal(attempts,1,'Reuse the CPU shell across a graphics loss')
        assert(after.ticks>before.ticks&&after.draws>0&&after.cityResident>0)
      }
      assert.deepEqual(errors,[])
    }finally{await ctx.close()}
  }
  if(enabled!=='restore')await run('stage')
  if(enabled!=='stage')await run('restore')
}finally{
  await browser?.close()
  await server.close()
}
