import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const root=resolve(process.argv[2]??'.')
const reproduce=process.argv.includes('--reproduce-stale-overwrite')
const selected=process.argv.find(arg=>arg.startsWith('--mode='))?.slice(7)
assert(!selected||['highway','arcade'].includes(selected),'Use --mode=highway or --mode=arcade')
const req=createRequire(join(root,'package.json'))
const {chromium}=req('playwright')
const {preview}=await import(pathToFileURL(req.resolve('vite')))
const {preferenceKey}=await import(pathToFileURL(join(root,'src/preferences.js')))
const server=await preview({root,base:'/highway/',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  for(const arcade of [false,true]){
    const mode=arcade?'arcade':'highway',stat=arcade?'arcadeBest':'best'
    if(selected&&selected!==mode)continue
    const context=await browser.newContext({viewport:{width:720,height:405},serviceWorkers:'block'})
    try{
      await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
      await context.routeWebSocket('**/*',s=>s.close())
      await context.addInitScript(({key,arcade})=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',
          weather:'clear',muted:true,music:true,effects:true,best:0,arcadeBest:0,thumbDefaultsRevision:20,
          handling:arcade?'sport':'classic',graphics:{adaptiveQuality:false,target:'30',resolution:60}}))
      },{key:preferenceKey,arcade})
      const errors=[]
      async function open(label){
        const page=await context.newPage()
        page.setDefaultTimeout(75000)
        page.on('pageerror',e=>errors.push(String(e)))
        await page.bringToFront()
        await page.goto(url)
        try{await page.waitForFunction(()=>window.highwayReport?.().phase==='menu'&&highwayReport().draws>0)}
        catch(error){throw new Error(mode+' tab '+label+' did not boot: '+JSON.stringify(await page.evaluate(()=>({
          title:document.title,phase:window.highwayReport?.().phase,notice:document.querySelector('#notice')?.textContent,
          ready:document.readyState,url:location.href
        })))+' '+errors.join('; '),{cause:error})}
        return page
      }
      const a=await open('A'),b=await open('B') // same storage, separate stale in-memory owners
      const phase=(p,value)=>p.waitForFunction(v=>window.highwayReport?.().phase===v,value)
      const click=(p,id)=>p.locator('#'+id).click()
      const settings=async p=>{await click(p,'settings');await phase(p,'settings');await click(p,'soundTab')}
      const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),preferenceKey)
      const projection=state=>({
        best:arcade?Math.max(0,...Object.values(state.records??{}).map(row=>row[stat]??0)):state[stat]??0,
        music:state.music,
        effects:state.effects,
        musicLevel:state.levels?.music??100,
        engineLevel:state.levels?.engine??100
      })
      const get=async p=>projection(await read(p))
      await settings(b)
      assert.equal(await b.locator('#music').getAttribute('aria-pressed'),'true')
      assert.equal((await get(a)).best,0)
      await a.bringToFront()
      if(!arcade)await click(a,'events')
      await click(a,arcade?'arcade':'start');await phase(a,'drive')
      if(arcade){
        await a.keyboard.press('f') // shipping throttle-lock action; earn a real score
        await a.waitForFunction(()=>highwayReport().score>0)
      }else{
        await a.keyboard.down('ArrowUp')
        try{await a.waitForFunction(()=>highwayReport().metres>8)}finally{await a.keyboard.up('ArrowUp')}
      }
      const achieved=await a.evaluate(({arcade})=>{
        const r=highwayReport()
        return {distance:r.metres,score:r.score,handling:r.handling,lost:r.lost}
      },{arcade})
      assert.equal(achieved.lost,false)
      assert.equal(achieved.handling,arcade?'sport':'classic')
      await click(a,'pause');await phase(a,'pause')
      const record=(await get(a)).best
      assert(arcade?record>=achieved.score&&achieved.score>0:record>=achieved.distance&&achieved.distance>8,
        'Expected a player-earned record persisted via Pause')
      await click(a,'soundTab')
      await a.locator('#vol-engine').fill('64')
      assert.equal((await get(a)).engineLevel,64)
      const before=await get(a)
      // No reload: B's Music UI still reflects the old loaded preference
      // snapshot. Mutate one flag, then a different leaf of the mix object.
      await b.bringToFront()
      await click(b,'music')
      await b.locator('#vol-music').fill('73')
      const afterB=await get(b)
      // Another no-reload write reverses roles, so A is now the stale owner.
      await a.bringToFront()
      await click(a,'effects')
      const afterA=await get(a)
      await b.bringToFront()
      await b.reload();await phase(b,'menu')
      const reloaded=await get(b)
      // Music toggle silences only this visit (installStreams). Preserve the
      // stored toggle across unrelated writes in that visit; after reload the
      // shipping UI intentionally enables it again and retains the fader.
      const persisted=({music,...state})=>state
      assert.deepEqual(persisted(reloaded),persisted(afterA))
      await settings(b)
      const startupMusic=await b.locator('#music').getAttribute('aria-pressed')
      assert.equal(startupMusic,'true')
      assert.equal(await b.locator('#effects').getAttribute('aria-pressed'),String(afterA.effects))
      assert.equal(await b.locator('#vol-music').inputValue(),String(afterA.musicLevel))
      assert.equal(await b.locator('#vol-engine').inputValue(),String(afterA.engineLevel))
      await click(b,'close');await phase(b,'menu')
      if(!arcade){
        await click(b,'events')
        assert.equal(await b.locator('#best').textContent(),Math.floor(reloaded.best).toLocaleString('en-US')+' m')
      }else{
        await click(b,'arcade');await phase(b,'drive')
        assert.equal(await b.evaluate(()=>highwayReport().arcadeBest),reloaded.best)
      }
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({mode,browser:browser.version(),achieved,before,afterB,afterA,reloaded,startupMusic}))
      if(reproduce){
        assert.deepEqual(afterB,{best:0,music:false,effects:true,musicLevel:73,engineLevel:100})
        assert.deepEqual(afterA,{best:record,music:true,effects:false,musicLevel:100,engineLevel:64})
      }else{
        assert.deepEqual(afterB,{best:record,music:false,effects:true,musicLevel:73,engineLevel:64})
        assert.deepEqual(afterA,{best:record,music:false,effects:false,musicLevel:73,engineLevel:64})
      }
    }finally{await context.close()}
  }
}finally{await browser?.close();await server.close()}
