import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// npm run build, then node tests/thumb-first-run.mjs [--case=all|mobile|fresh|legacy|desktop|stock]
// Stock positively seeds the previous Thumb switches for comparison. Fresh
// writes no preferences at all, and reads actual Controls before driving.
const selected=process.argv.find(s=>s.startsWith('--case='))?.slice(7)??'all'
assert(['all','mobile','fresh','legacy','desktop','stock'].includes(selected),'Invalid case')
const modes=selected==='all'?['fresh','legacy','desktop']:selected==='mobile'?['fresh','legacy']:[selected]
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const key='highway.afterglow.v1'
const oldHud={'city/touch-wide':{pause:[.26,.41],_sizes:{pause:110}}}
const failures=[]
let browser
try{
  const args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[...args,'--enable-gpu','--use-angle=d3d11']}:{args:[...args,'--enable-unsafe-swiftshader']})
  for(const mode of modes){
    const desktop=mode==='desktop'
    const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
    const ctx=await browser.newContext({...desktop?{viewport:{width:1100,height:660},hasTouch:false,isMobile:false}:
      {...phone,viewport:{width:896,height:414}},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[],bad=[],offOrigin=[]
    let page
    try{
      await ctx.route('**/*',r=>{
        const target=new URL(r.request().url())
        if(target.origin===origin||target.protocol==='data:'||target.protocol==='blob:')return r.continue()
        offOrigin.push(target.origin)
        return r.abort('blockedbyclient')
      })
      await ctx.routeWebSocket('**/*',s=>{offOrigin.push(new URL(s.url()).origin);s.close()})
      await ctx.addInitScript(({key,mode,oldHud})=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        if(mode!=='desktop')Object.defineProperty(navigator,'standalone',{value:true})
        window.beforeThumbPreferences=localStorage.getItem(key)
        if(window.beforeThumbPreferences===null){
          if(mode==='stock')localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
            control:'thumb',analog:{layout:2,anywherePad:true,fixedPad:false,driftPull:true,pushNitro:true,keepThumb:true}}))
          if(mode==='legacy')localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
            variant:1,sensitivity:73,view:'chase',control:'touch',hudLayouts:oldHud,
            analog:{layout:2,anywherePad:true,fixedPad:false,driftPull:false,pushNitro:false,steerSensitivity:.83,padX:.36}}))
        }
        window.thumbNative=[]
        addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')thumbNative.push(e.target.id)},true)
      },{key,mode,oldHud})
      page=await ctx.newPage()
      page.setDefaultTimeout(75000)
      page.on('pageerror',err=>errors.push(err.message))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
      const el=id=>page.locator('#'+id)
      const act=selector=>desktop?page.locator(selector).click():page.locator(selector).tap()
      const pressed=selector=>page.locator(selector).getAttribute('aria-pressed')
      const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0&&!window.highwayReport().lost)
      async function touchOptions(){
        await act('#settings')
        await act('#controlsTab')
        await act('#controlDevices [aria-controls="touchControls"]')
        if(!await el('analogSettings').evaluate(e=>e.open))await act('#analogSettings summary')
      }
      async function choice({device='thumb',layout='anywherePad',advanced=true}={}){
        assert.equal(await pressed('#controls [data-value="'+device+'"]'),'true')
        for(const id of ['fixedPad','anyPad','anywherePad'])assert.equal(await pressed('#'+id),String(id===layout),id)
        for(const id of ['driftPull','pushNitro'])assert.equal(await pressed('#'+id),String(advanced),id)
      }
      async function foxfire(){
        await act('#downhill')
        await act('#summits nav button[data-side="1"]')
        const route=page.locator('#summits div button').filter({hasText:'Foxfire Steps'})
        if(desktop)await route.click()
        else await route.tap()
        await page.waitForFunction(()=>{const r=highwayReport()
          return r.phase==='drive'&&r.course?.name==='Foxfire Steps'&&r.course.direction===1&&r.draws>0
        })
      }
      const snap=()=>page.evaluate(()=>{
        const r=highwayReport(),p=r.physics
        return {ticks:r.ticks,metres:r.metres,speed:r.speed,control:r.control,handling:r.handling,hits:r.hits,
          nitro:r.nitro,tank:r.tank,throttle:p?.throttle,brake:p?.brake,handbrake:p?.handbrake,
          steer:r.steer,lookYaw:r.lookYaw,lost:r.lost}
      })
      const prefs=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'{}'),key)
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await ready()
      assert.equal(await page.evaluate(()=>beforeThumbPreferences),null,'Context did not start with vacant preferences')
      if(desktop){
        assert(await page.evaluate(()=>matchMedia('(pointer:fine)').matches&&!matchMedia('(pointer:coarse)').matches))
        await foxfire()
        assert(await page.evaluate(()=>document.documentElement.classList.contains('desktop')))
        const idle=await snap()
        assert.equal(idle.control,'touch','Fresh desktop settings must not be switched to Thumb')
        await page.keyboard.down('w')
        let gas
        try{
          await page.waitForFunction(before=>{const r=highwayReport()
            return r.metres>before+2&&r.physics.throttle>.85&&r.nitro<.05
          },idle.metres,{timeout:10000})
          gas=await snap()
        }finally{await page.keyboard.up('w')}
        await page.waitForFunction(()=>highwayReport().physics.throttle<.12)
        assert(await el('stick').isHidden())
        console.log('DESKTOP real W gas and release, no floating pad or Nitro',JSON.stringify({idle,gas}))
      }else if(mode==='legacy'){
        await touchOptions()
        await choice({device:'touch',advanced:false})
        const before=await prefs()
        assert.equal(before.control,'touch','Saved Arrows must not become Thumb')
        assert(Number.isSafeInteger(before.thumbDefaultsRevision)&&before.thumbDefaultsRevision>=1,'Migration marker was not persisted')
        assert.equal(before.sensitivity,73)
        assert.equal(before.analog?.steerSensitivity,.83)
        assert.equal(before.analog?.padX,.36)
        assert.equal(before.variant,1)
        assert.deepEqual(before.hudLayouts,oldHud)
        await act('#fixedPad')
        await choice({device:'touch',layout:'fixedPad',advanced:false})
        await act('#close')
        await page.reload({waitUntil:'domcontentloaded'})
        await ready()
        await touchOptions()
        await choice({device:'touch',layout:'fixedPad',advanced:false})
        const after=await prefs()
        assert.equal(after.control,'touch')
        assert.equal(after.thumbDefaultsRevision,before.thumbDefaultsRevision)
        assert.equal(after.sensitivity,73)
        assert.equal(after.analog?.steerSensitivity,.83)
        assert.equal(after.analog?.padX,.36)
        assert.equal(after.variant,1)
        assert.deepEqual(after.hudLayouts,oldHud)
        console.log('LEGACY one-time migration preserved Anywhere/no-gesture choices, pad position, mode/sensitivity/HUD/car; explicit Fixed survives reload')
      }else{
        assert(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches))
        await touchOptions()
        if(mode==='fresh'){
          await choice({device:'touch',layout:'fixedPad'})
          await act('#controls [data-value="thumb"]')
          await choice({layout:'fixedPad'})
          await act('#anywherePad') // separately exercise the explicit floating option
        }
        await choice()
        console.log(mode.toUpperCase()+' verified Thumb, Anywhere, pull E-brake and push Nitro in actual Controls')
        await act('#close')
        // Test the same stock analog input on an open City street, not by
        // holding the slide input into Foxfire's narrow first bends.
        await act('#city')
        await page.waitForFunction(()=>{const r=highwayReport()
          return r.phase==='drive'&&!!r.city&&!r.city.pass&&r.draws>0
        })
        const initial=await snap()
        assert.equal(initial.control,'thumb')
        assert(['sport','pro','downhill','adrenaline'].includes(initial.handling),'Gesture probes require the analog driving path')
        assert(await el('stick').isHidden()&&await el('thumbGuide').isHidden())
        const touch=await ctx.newCDPSession(page)
        const send=(type,points=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points})
        const find=()=>page.evaluate(()=>{
          for(const y of [122,133,145,111])for(const x of [422,460,380,496,344,532,308])
            if(y<innerHeight*.38&&document.elementFromPoint(x,y)?.id==='hud')return {x,y}
          return null
        })
        const centered=async p=>{
          await el('stick').waitFor({state:'visible',timeout:6000})
          const box=await el('stick').boundingBox()
          assert(Math.abs(box.x+box.width*.5-p.x)<1.75&&Math.abs(box.y+box.height*.5-p.y)<1.75,
            'Floating pad center moved away from the contact origin')
        }
        const start=await find()
        assert(start,'No free top-screen glass for a real Thumb contact')
        const at=(p,dx,dy,id)=>[{x:p.x+dx,y:p.y+dy,id}]
        let full,boost,retract,straight,slide
        await send('touchStart',at(start,0,0,1))
        try{
          await centered(start)
          await send('touchMove',at(start,20,-60,1))
          await centered(start)
          await page.waitForFunction(()=>{const r=highwayReport()
            return r.physics.throttle>.85&&r.nitro<.04&&r.steer>.03&&document.getElementById('stick').classList.contains('canBoost')
          },null,{timeout:8500})
          full=await snap()
          assert(full.tank>=initial.tank-.003,'First full diagonal must not spend Nitro')
          assert(full.brake<.08&&full.handbrake<.08,'Initial full gas also braked')
          await send('touchMove',at(start,0,-88,1))
          await centered(start)
          await page.waitForFunction(()=>{const r=highwayReport()
            return r.nitro>.2&&r.physics.throttle>.8&&document.getElementById('stick').classList.contains('boosting')
          },null,{timeout:8500})
          boost=await snap()
          assert(boost.brake<.08&&boost.handbrake<.08&&boost.tank<full.tank)
          await send('touchMove',at(start,0,-60,1))
          // Demonstrate boost falling with gas still held, then let its
          // visual/physics tail decay after releasing the accelerator.
          await page.waitForFunction(max=>{const r=highwayReport()
            return r.nitro<max&&r.physics.throttle>.85&&!document.getElementById('stick').classList.contains('boosting')
          },Math.min(.95,boost.nitro-.02),{timeout:8500})
          retract=await snap()
        }finally{await send('touchEnd')}
        await el('stick').waitFor({state:'hidden',timeout:6000})
        await page.waitForFunction(()=>{const r=highwayReport();return r.physics.throttle<.12&&r.nitro<.05},null,{timeout:8500})
        const pull=await find()
        assert(pull,'No free upper glass for a new brake contact')
        await send('touchStart',at(pull,0,0,2))
        try{
          await centered(pull)
          await send('touchMove',at(pull,0,81,2))
          await centered(pull)
          await page.waitForFunction(()=>{const r=highwayReport()
            return r.physics.brake>.6&&r.physics.handbrake<.07&&r.nitro<.05
          },null,{timeout:8500})
          straight=await snap()
          await send('touchMove',at(pull,38,81,2))
          await centered(pull)
          await page.waitForFunction(()=>{const r=highwayReport(),p=r.physics
            return p.handbrake>.35&&p.brake<.35&&p.throttle<.1&&r.nitro<.05&&r.steer>.12
          },null,{timeout:8500})
          slide=await snap()
        }finally{await send('touchCancel')}
        await el('stick').waitFor({state:'hidden',timeout:6000})
        await page.waitForFunction(()=>{const r=highwayReport(),p=r.physics;return p.handbrake<.12&&p.brake<.12&&p.throttle<.12},null,{timeout:8500})
        const up=await snap()
        assert(!up.lost)
        for(const p of [full,boost,retract,straight,slide,up])
          assert(Math.abs(p.lookYaw-initial.lookYaw)<.015,'Thumb contact changed the free-look yaw')
        assert.equal((await page.evaluate(()=>thumbNative)).filter(id=>id==='hud').length,2)
        console.log(mode.toUpperCase()+' trusted upper-glass gas then boost; straight service brake then steered E-brake; release/cancel clear',JSON.stringify({origin:start,initial,full,boost,retract,straight,slide,up}))
      }
      assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(offOrigin,[])
    }catch(error){
      if(page)console.error(mode,'at failure',await page.evaluate(()=>{const r=window.highwayReport?.()
        return {phase:r?.phase,control:r?.control,throttle:r?.physics?.throttle,nitro:r?.nitro,brake:r?.physics?.brake,
          handbrake:r?.physics?.handbrake,hits:r?.hits,metres:r?.metres,lost:r?.lost,touches:window.thumbNative,notice:document.querySelector('#notice')?.textContent}
      }).catch(()=>null),{errors,bad,offOrigin})
      failures.push(error)
    }finally{await ctx.close()}
  }
  if(failures.length)throw new AggregateError(failures,'One or more first-run control scenarios failed')
}finally{
  await browser?.close()
  await new Promise((ok,no)=>server.httpServer.close(e=>e?no(e):ok()))
}
