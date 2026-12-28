import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  for(const mobile of [true,false]){
    const context=await browser.newContext({...mobile?devices['iPhone 11 Pro Max landscape']:{viewport:{width:960,height:540}},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
      await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
      await context.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',
          JSON.stringify({quickMode:'solo',quality:'eco',muted:true,music:false,effects:false,graphics:{adaptiveQuality:false,target:'60',resolution:80}}))
      })
      const page=await context.newPage()
      page.setDefaultTimeout(75000)
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|framebuffer|three\./i.test(m.text()))errors.push(m.text())})
      const el=id=>page.locator('#'+id),click=id=>el(id).click()
      async function wait(pc,active=pc){
        await page.waitForFunction(([pc,active])=>window.highwayReport?.().draws>0&&
          (highwayReport().graphicsPreset==='pc')===pc&&highwayReport().pcEffects===active,[pc,active])
      }
      await page.goto(url);await wait(false)
      const before=await page.evaluate(()=>highwayReport().requestedFps)
      await click('settings');await click('viewTab');await click('pcPreset')
      assert.equal(await el('pcPreset').getAttribute('aria-pressed'),'true');await wait(true)
      assert.equal(await page.evaluate(()=>highwayReport().requestedFps),before)
      assert.equal(await page.evaluate(()=>highwayReport().samples),0)
      assert.equal(await page.evaluate(()=>highwayReport().pcFullEffects),!mobile)
      await page.locator('#experimentalGraphics > summary').click()
      const exp=id=>page.locator('[data-experimental="'+id+'"]')
      const toggle=async id=>{const el=exp(id),group=el.locator('xpath=ancestor::details[contains(@class,"experimentalGroup")]');if(await group.count()&&!await group.evaluate(e=>e.open))await group.locator('summary').click();await el.click()}
      assert.equal(await exp('headlightSurfaces').getAttribute('aria-pressed'),'true')
      await toggle('headlightSurfaces')
      await page.waitForFunction(()=>{const e=highwayReport().pcExperimental;return e&&!e.headlightSurfaces&&e.directLighting})
      assert.equal(await exp('heatHaze').getAttribute('aria-pressed'),'false')
      assert.equal(await exp('playerShadow').getAttribute('aria-pressed'),'false')
      assert.equal(await el('pcSaturation').count(),0)
      assert.equal(await exp('filmic').count(),0)
      assert.equal(await exp('fisheye').getAttribute('aria-pressed'),'true')
      assert.equal(await exp('aberration').getAttribute('aria-pressed'),'false')
      for(const id of ['fisheye','aberration'])await toggle(id)
      await page.waitForFunction(()=>{const e=highwayReport().pcExperimental;return e&&!e.fisheye&&e.aberration})
      for(const id of ['normalMap','roughnessMap','parallax','fresnel','ripples','caustics','planarReflection','heatHaze','playerShadow','surfaceMaps','carFinish','fog','godRays','bloom','motionBlur','ssao'])await toggle(id)
      await page.waitForFunction(()=>{const e=highwayReport().pcExperimental;return e?.heatHaze&&e.playerShadow&&!e.surfaceMaps&&!e.carFinish&&!e.fog&&!e.godRays&&!e.bloom&&!e.motionBlur&&!e.ssao&&!e.normalMap&&!e.roughnessMap&&!e.parallax&&!e.fresnel&&!e.ripples&&!e.caustics&&!e.planarReflection})
      await page.reload();await wait(true)
      await click('settings');await click('viewTab');await page.locator('#experimentalGraphics > summary').click()
      assert.equal(await exp('headlightSurfaces').getAttribute('aria-pressed'),'false')
      assert.equal(await exp('heatHaze').getAttribute('aria-pressed'),'true')
      assert.equal(await exp('playerShadow').getAttribute('aria-pressed'),'true')
      assert.equal(await el('pcSaturation').count(),0)
      assert.equal(await exp('fisheye').getAttribute('aria-pressed'),'false')
      assert.equal(await exp('aberration').getAttribute('aria-pressed'),'true')
      await click('experimentalReset')
      await page.waitForFunction(()=>{const e=highwayReport().pcExperimental;return e&&e.headlightSurfaces&&!e.heatHaze&&!e.playerShadow&&e.bloom&&e.fisheye&&!e.aberration&&e.surfaceMaps})
      await page.locator('#experimentalGraphics > summary').click()
      const flags=await page.evaluate(()=>{const r=highwayReport();return [r.pcIlluminatedSmoke,r.pcFacadeDetail,r.pcFleetMotion,r.pcReflectionReady]})
      assert.deepEqual(flags,[!mobile,!mobile,!mobile,false])
      await click('saver');await wait(false)
      assert.equal(await el('pcPreset').getAttribute('aria-pressed'),'false')
      assert.equal(await page.evaluate(()=>highwayReport().requestedFps),30)
      await click('saver');await wait(true)
      await click('close');await click('downhill')
      await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).click()
      await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().course&&highwayReport().draws>0)
      await wait(true)
      // Foxfire is a moon/firefly route: a permanent sunny shadow was a
      // user-visible defect. No directional or local-player shadow by default.
      await page.waitForFunction(()=>highwayReport().pcShadowReady===false&&highwayReport().pcSunShadowStrength===0)
      await page.waitForFunction(mobile=>highwayReport().pcAmbientOcclusion===!mobile,mobile)
      if(mobile)assert.equal(await page.evaluate(()=>highwayReport().pcDynamicReflection.faceDraws),0)
      // Let the actual scene submit twice, without claiming physical phone FPS.
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      await click('pause');await click('viewTab');await click('pcPreset');await wait(false)
      assert.equal(await page.evaluate(()=>highwayReport().pcShadowReady),false)
      await click('pcPreset');await wait(true)
      await page.reload();await wait(true)
      await click('settings');await click('viewTab');assert.equal(await el('pcPreset').getAttribute('aria-pressed'),'true')
      await click('pcPreset');await wait(false)
      assert.equal(await page.evaluate(()=>highwayReport().requestedFps),before)
      assert.deepEqual(errors,[])
      console.log(mobile?'landscape touch':'desktop', 'PC, saver, recovery, reload and downhill passed')
    }finally{await context.close()}
  }
}finally{await browser?.close();await server.close()}
