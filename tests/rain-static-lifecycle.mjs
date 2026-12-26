// Exercise the real page/click handlers. Manual RAF delivers a menu callback
// before and after a blocked launch, plus a cold launch that never idled.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const runs=[]
  for(const cold of [true,false]){
    const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],viewport:{width:544,height:252},deviceScaleFactor:1,serviceWorkers:'block'}),gate=Promise.withResolvers()
    const errors=[];let testingLoss=false
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'&&!/\.(?:mp3|wav|ogg|m4a|flac)$/i.test(new URL(r.request().url()).pathname)?r.continue():r.abort())
      await ctx.route(/\/src\/city\/view\.js(?:\?|$)/,async r=>{await gate.promise;return r.continue()})
      await ctx.routeWebSocket('**/*',s=>s.close())
      await ctx.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,music:false,effects:false,smooth:false,rainFX:true,variant:0,view:'chase',control:'touch',handling:'sport',weather:'rain',graphics:{adaptiveQuality:false,target:'30',aa:'none'}}))
        let next=0,now=0,hidden=false;const callbacks=new Map()
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden})
        Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'})
        window.requestAnimationFrame=fn=>{callbacks.set(++next,fn);return next}
        window.cancelAnimationFrame=id=>callbacks.delete(id)
        window.fixtureStep=()=>{now=now?now+16.667:performance.now();for(const [id,fn] of [...callbacks])if(callbacks.delete(id))fn(now)}
        window.fixtureVisibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))}
        window.rainWrites=[]
        const seedValues=new Float32Array(4);let seed=298161
        for(let i=0;i<4;i++){seed=Math.imul(seed,1664525)+1013904223>>>0;seedValues[i]=seed/4294967296}
        const raw=WebGL2RenderingContext.prototype.bufferData
        WebGL2RenderingContext.prototype.bufferData=function(target,data,...tail){
          if(data?.length===4480&&seedValues.every((x,i)=>data[i]===x))rainWrites.push({bytes:data.byteLength,phase:window.highwayReport?.().phase??'startup',hidden:document.hidden,busy:!!document.querySelector('#city:disabled')})
          return raw.call(this,target,data,...tail)
        }
      })
      const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(testingLoss&&/THREE.WebGLRenderer: Context Lost/i.test(m.text()))return;if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await p.goto(url)
      await p.waitForFunction(()=>window.highwayReport?.().draws>0,null,{polling:100,timeout:60000})
      const step=async n=>{for(let i=0;i<n;i++)await p.evaluate(()=>fixtureStep())}
      const report=()=>p.evaluate(()=>({writes:rainWrites,phase:highwayReport().phase,weather:highwayReport().weather,rain:highwayReport().weatherDraw,ticks:highwayReport().ticks}))
      assert.deepEqual((await report()).writes,[],'no geometry in startup draw')
      if(!cold){
        const request=p.waitForRequest(/\/src\/city\/view\.js(?:\?|$)/)
        await p.evaluate(()=>document.querySelector('#city').click());await request
        assert(await p.locator('#city').isDisabled())
        await step(8)
        assert.deepEqual((await report()).writes,[],'a pending City launch is not a spare menu callback')
        await p.evaluate(()=>fixtureVisibility(true));await step(5)
        assert.deepEqual((await report()).writes,[],'hidden page must not start a GPU upload')
        gate.resolve()
        await p.evaluate(()=>{fixtureVisibility(false);document.querySelector('#downhill').click()});assert(await p.locator('#city').isEnabled())
        assert(await p.locator('#summits').isVisible())
        await step(8)
        assert.deepEqual((await report()).writes,[],'open route chooser is not a spare Home callback')
        await p.evaluate(()=>{document.querySelector('#summits header button').click();document.querySelector('#rainFX').click()})
        await step(8)
        assert.deepEqual((await report()).writes,[],'disabled weather FX do not prewarm')
        await p.evaluate(()=>document.querySelector('#rainFX').click())
        await step(10)
        assert.deepEqual((await report()).writes,[{bytes:17920,phase:'menu',hidden:false,busy:false}])
        await step(8)
        assert.equal((await report()).writes.length,1,'no repeat while idling')
      }
      await p.evaluate(()=>document.querySelector('#arcade').click())
      await step(10)
      const ride=await report()
      assert.equal(ride.phase,'drive');assert.equal(ride.weather.rain,1);assert(ride.rain.curtain>0)
      const phase=cold?'drive':'menu'
      assert.deepEqual(ride.writes,[{bytes:17920,phase,hidden:false,busy:false}],'cold fallback must still upload once at the real draw')
      await step(12)
      assert.equal((await report()).writes.length,1,'no additional generation upload while driving')
      await p.evaluate(()=>{document.querySelector('#pause').click();document.querySelector('#home').click()})
      await step(8)
      assert.equal((await report()).phase,'menu')
      assert.equal((await report()).writes.length,1,'returning after real rain uses the same generation')
      let restored=false
      if(!cold){
        testingLoss=true
        const loss=await p.evaluate(()=>new Promise((resolve,reject)=>{
          const canvas=document.querySelector('#canvas'),gl=canvas.getContext('webgl2'),extension=gl.getExtension('WEBGL_lose_context')
          if(!extension)return resolve(false)
          const lostDeadline=setTimeout(()=>reject(Error('Context loss event timed out')),10000)
          canvas.addEventListener('webglcontextlost',()=>{clearTimeout(lostDeadline);resolve(true)},{once:true})
          window.restoreFixtureContext=()=>new Promise((done,fail)=>{const deadline=setTimeout(()=>fail(Error('Context restore event timed out')),10000);canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(deadline);done()},{once:true});extension.restoreContext()})
          extension.loseContext()
        }))
        assert(loss,'real context recovery is available')
        await step(5)
        assert.equal((await report()).writes.length,1,'no warm work while the context is lost')
        await p.waitForTimeout(100)
        await p.evaluate(()=>restoreFixtureContext())
        await step(10)
        assert.deepEqual((await report()).writes,[{bytes:17920,phase:'menu',hidden:false,busy:false},{bytes:17920,phase:'menu',hidden:false,busy:false}])
        await step(6)
        assert.equal((await report()).writes.length,2,'only one new idle upload in the recovered generation')
        restored=true
      }
      runs.push({cold,ride,restored})
      assert.deepEqual(errors,[])
    }finally{gate.resolve();await ctx.close()}
  }
  console.log(JSON.stringify({cold: runs[0],prewarmed:runs[1],transitionAndHiddenSkipped:true}))
}finally{await browser?.close();await server.close()}
