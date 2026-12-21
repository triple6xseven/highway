import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {writeFile} from 'node:fs/promises'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Native UI: trusted CDP touches with two different finger IDs. Chromium
// can lift only the action finger by specifying it in touchEnd. The steer
// finger is neither moved nor released until after the action checkpoint.
// --expect=broken demonstrates pre-fix state; --expect=fixed checks repair.
// --isolated-handler adds a programmatic click only to isolate the existing
// reset code path from native non-primary-click synthesis.
// Build before running. The installed Playwright Chromium is the
// default; CHROMIUM_EXECUTABLE selects another compatible Chromium.
//   npm run build
//   node tests/downhill-two-touch.mjs
//   node tests/downhill-two-touch.mjs --mode=city --cases=retry:left,recover:right
//   node tests/downhill-two-touch.mjs --root=../baseline --expect=broken --isolated-handler
const option=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)
const root=resolve(option('root')??fileURLToPath(new URL('../',import.meta.url)))
const expected=option('expect')??'fixed',mode=option('mode')??'standalone'
assert(['broken','fixed'].includes(expected)&&['standalone','city'].includes(mode))
const output=option('out'),build=option('build'),cases=option('cases')?.split(',')??['retry:left','recover:right','retry:right','recover:left']
const isolate=process.argv.includes('--isolated-handler')
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
  '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
const rows=[],errors=[],network=[]
try{
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  for(const name of cases)for(const kind of isolate?['touch','handler']:['touch']){
    const [operation,side]=name.split(':')
    assert(['retry','recover'].includes(operation)&&['left','right'].includes(side))
    console.error('Downhill touch fixture',mode,operation,side,kind)
    const context=await browser.newContext({...phone,viewport:{width:720,height:340},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      await context.route('**/*',r=>{
        const req=r.request()
        if(new URL(req.url()).origin===origin&&['GET','HEAD'].includes(req.method()))return r.continue()
        network.push([req.method(),req.url()])
        return r.abort('blockedbyclient')
      })
      await context.routeWebSocket('**/*',s=>{network.push(['WS',s.url()]);s.close()})
      await context.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.city.explore1','ridge2')
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
          control:'touch',showLeader:false,view:'chase',handling:'sport',weather:'clear',
          graphics:{target:'30',adaptiveQuality:false}}))
      })
      const page=await context.newPage()
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      const el=id=>page.locator('#'+id)
      const wait=(fn,args)=>page.waitForFunction(fn,args,{polling:42,timeout:55000})
      const capture=()=>page.evaluate(()=>{
        const r=highwayReport()
        return {phase:r.phase,route:r.course?.name??r.city?.pass,x:r.x,station:r.metres,climb:r.city?.climb,
          speed:r.speed,driveTime:r.rideTime,steer:r.steer,throttle:r.physics?.throttle,
          physicsSteering:r.physics?.wheelAngle,ticks:r.ticks,warps:r.warps,hits:r.hits,lost:r.lost,
          active:['left','right'].filter(id=>document.getElementById(id).classList.contains('active')),
          notice:document.getElementById('notice').textContent}
      })
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await wait(()=>window.highwayReport?.().draws>0)
      if(build)assert((await page.evaluate(()=>highwayReport().build)).startsWith(build),'unexpected build revision')
      const route=mode==='city'?'Foxfire Steps':'Sunline FM'
      if(mode==='city'){
        await el('city').tap()
        await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
        await el('cityStop').tap();await el('passView').tap()
        await page.locator('#passList button[data-pass="ridge2"]').tap()
        await el('passSummit').tap()
      }else{
        await el('downhill').tap()
        await page.locator('#summits nav button[data-side="1"]').tap()
        await page.locator('#summits div button').filter({hasText:route}).tap()
      }
      await wait(({route,mode})=>{
        const r=highwayReport()
        return r.phase==='drive'&&r.draws>0&&(mode==='city'?r.city?.pass:r.course?.name)===route
      },{route,mode})
      // Reach unmistakably off-start so native Retry and Recover are
      // distinguishable by station behavior, not by an on-screen toast.
      const spawn=await capture()
      await page.keyboard.down('ArrowUp')
      try{
        await wait(({spawn,mode})=>{
          const r=highwayReport()
          return r.speed>4&&(mode==='city'?spawn.climb-r.city.climb:r.metres-spawn.station)>6
        },{spawn,mode})
      }finally{await page.keyboard.up('ArrowUp')}
      const action=operation==='retry'?'restartClimb':'recoverCity'
      await el(action).waitFor({state:'visible'})
      await page.evaluate(({side,action})=>{
        window.downhillTouchInput=[]
        for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture','touchstart','touchend','touchcancel','click'])window.addEventListener(name,e=>{
          const id=e.target.closest?.('button')?.id
          if(id===side||id===action)downhillTouchInput.push({
            type:name,target:id,trusted:e.isTrusted,primary:e.isPrimary,pointer:e.pointerId,
            reportedTouches:[...e.touches??[]].map(t=>t.identifier),changed:[...e.changedTouches??[]].map(t=>t.identifier)
          })
        },true)
      },{side,action})
      const session=await context.newCDPSession(page)
      const point=async(id,finger)=>{
        const b=await el(id).boundingBox()
        assert(b,'No target '+id)
        const x=b.x+b.width/2,y=b.y+b.height/2
        assert(await el(id).evaluate((n,[x,y])=>n.contains(document.elementFromPoint(x,y)),[x,y]),'Target covered: '+id)
        return {x,y,id:finger}
      }
      const steer=await point(side,11),reset=await point(action,22)
      const sign=side==='left'?-1:1
      const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
      await touch('touchStart',[steer])
      let before,after,driven,events,steeringContinued,post
      try{
        await wait(({sign,side})=>document.getElementById(side).classList.contains('active')&&highwayReport().steer*sign>.14,{sign,side})
        before=await capture()
        if(kind==='touch'){
          await touch('touchStart',[steer,reset])
          await touch('touchEnd',[reset])
        }else await el(action).evaluate(node=>node.click())
        // Wait for new physics steps, not an arbitrary sleep. Retry resets
        // the public tick counter to 0; Recover leaves its clock running.
        await wait(({before,operation})=>{
          const r=highwayReport()
          return operation==='retry'&&r.warps>before.warps?r.ticks>=12:r.ticks>=before.ticks+12
        },{before,operation})
        after=await capture()
        // Restart intentionally parks the car until the accelerator starts
        // the next practice run. Use a different physical input to let the
        // solver make progress; never re-touch or move the steering finger.
        await page.keyboard.down('ArrowUp')
        try{
          await wait(({after,mode})=>{
            const r=highwayReport()
            const distance=mode==='city'?after.climb-r.city.climb:r.metres-after.station
            return r.rideTime>after.driveTime+.18&&r.speed>1.3&&distance>.4
          },{after,mode})
        }finally{await page.keyboard.up('ArrowUp')}
        driven=await capture()
        events=await page.evaluate(()=>downhillTouchInput.slice())
        steeringContinued=after.active.includes(side)&&driven.active.includes(side)&&driven.steer*sign>.12
      }finally{await touch('touchEnd',[])}
      await wait(()=>!document.getElementById('left').classList.contains('active')&&!document.getElementById('right').classList.contains('active')&&Math.abs(highwayReport().steer)<.10)
      post=await capture()
      assert(!after.lost&&after.phase==='drive'&&after.route===route)
      const activated=after.warps===before.warps+1
      if(kind==='touch'){
        assert(events.some(e=>e.type==='pointerdown'&&e.target===side&&e.trusted&&e.primary))
        assert(events.some(e=>e.type==='pointerdown'&&e.target===action&&e.trusted&&!e.primary))
        assert(events.some(e=>e.type==='pointerup'&&e.target===action&&e.trusted&&!e.primary))
        assert(events.some(e=>e.type==='touchend'&&e.target===action&&e.trusted&&e.reportedTouches.includes(11)&&!e.reportedTouches.includes(22)))
        assert(!events.some(e=>e.target===side&&['pointerup','pointercancel','lostpointercapture'].includes(e.type)),'steer contact is still physically held')
      }
      const row={mode,route,operation,side,kind,before,after,driven,post,activated,steeringContinued,events}
      rows.push(row)
      console.log(JSON.stringify(row))
      if(expected==='broken'){
        if(kind==='touch'){
          assert(!activated&&steeringContinued,'pre-fix non-primary touch should do nothing without dropping steer')
          assert(!events.some(e=>e.type==='click'&&e.target===action),'browser did not synthesize a click')
        }else assert(activated&&!steeringContinued,'invoking the correct old handler still clears the held steer')
      }else{
        assert(activated,'held steering prevented the real action or action ran twice')
        assert(steeringContinued,'action dropped steering even though its contact stayed physically held')
      }
      if(activated){
        const moved=mode==='city'?before.climb-after.climb:after.station-before.station
        assert(operation==='retry'?moved< -5:Math.abs(moved)<5,'Retry jumps to start; Recover keeps the station')
      }
      assert.equal(post.phase,'drive')
      assert.equal(post.warps,after.warps,'a trailing click on the final release must not reset again')
    }finally{await context.close()}
  }
  assert.deepEqual(network,[])
  assert.deepEqual(errors,[])
  if(output)await writeFile(output,JSON.stringify(rows,null,2)+'\n')
}finally{await browser.close();await server.close()}
