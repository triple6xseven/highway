// npm run build && node tests/pass-hud-first-launch.mjs
// Test DOM geometry, not frame rate. The game and its real layout observers
// run, but skip WebGL draw submission. No test hooks in the shipping app.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',build:{outDir:process.env.HUD_TEST_DIST||'dist'},logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const initialViewport={width:414,height:896},sizes=[[390,844],[414,896],[568,1229],[710,1536],[667,375],[844,390],[896,414]]
const errors=[],selectors=['#angleMeter','#angleMeter>.cleanDrift','#flow','#speed','#fps','#layoutBar']
const liveIds='left right gas brake handbrake nitro driveHorn driveRewind pause switchView rear recoverCity descentChip passRanks passGhost restartClimb cityRadar streetDuel cityStop rideSocial radioGesture quickChat'.split(' ')
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max']
  async function phonePage(layouts){
    const c=await browser.newContext({...phone,viewport:initialViewport,deviceScaleFactor:1,serviceWorkers:'block'})
    await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await c.routeWebSocket('**/*',s=>s.close())
    await c.addInitScript(layouts=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'standalone',{value:true})
      for(const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(api)
        for(const m of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer'])
          if(typeof api.prototype[m]==='function')api.prototype[m]=()=>{}
      const key='highway.afterglow.v1'
      window.hudHadPrefs=localStorage.getItem(key)!==null
      if(layouts)localStorage.setItem(key,JSON.stringify({control:'touch',hudLayouts:layouts}))
      // Unlock only the map destination, without setting HUD/control preferences.
      localStorage.setItem('highway.city.explore1','ridge5')
    },layouts)
    const p=await c.newPage()
    p.setDefaultTimeout(45000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(url)
    await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    assert.equal(await p.evaluate(()=>hudHadPrefs),false)
    await p.evaluate(()=>document.fonts.ready)
    return {p,c}
  }
  const click=(p,id)=>p.locator('#'+id).evaluate(n=>n.click())
  const layer=async(p,id)=>{
    await click(p,'hudLayoutLayer')
    await p.locator('#hudLayerOptions [data-layer="'+id+'"]').evaluate(n=>n.click())
    await p.waitForFunction(id=>document.getElementById('hud').dataset.layoutLayer===id,id)
  }
  async function geometry(p,mode,editor){
    const row=await p.evaluate(({selectors,liveIds,editor})=>{
      const nodes=[...new Set(document.querySelectorAll([...selectors,...(editor?['#hud [data-layout-item]']:liveIds.map(id=>'#'+id))].join(',')))]
      const items=nodes.map(n=>({n,b:n.getBoundingClientRect()})).filter(({n,b})=>b.width&&b.height&&getComputedStyle(n).visibility==='visible')
      const conflicts=[],blocked=[],bounds={},safe=document.getElementById('touchBounds').getBoundingClientRect()
      const id=n=>n.id||n.className
      for(const [i,{n,b}] of items.entries()){
        const center=[b.x+b.width/2,b.y+b.height/2]
        bounds[id(n)]=[b.x,b.y,b.width,b.height]
        if(n.matches('button,[data-layout-item]')&&!n.contains(document.elementFromPoint(...center)))blocked.push(id(n))
        if(id(n)!=='layoutBar'&&(b.left<safe.left-1||b.right>safe.right+1||b.top<safe.top-1||b.bottom>safe.bottom+1))blocked.push(id(n)+':inset')
        for(const {n:k,b:a} of items.slice(0,i)){
          if(n.contains(k)||k.contains(n))continue
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.8&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.8)
            conflicts.push([id(n),id(k)])
        }
      }
      return {viewport:[innerWidth,innerHeight],conflicts,blocked,bounds}
    },{selectors,liveIds,editor})
    console.log(JSON.stringify({mode,editor,viewport:row.viewport,measured:Object.keys(row.bounds).length,conflicts:row.conflicts,blocked:row.blocked}))
    assert.deepEqual(row.conflicts,[],mode+' '+row.viewport+': '+JSON.stringify(row.bounds))
    assert.deepEqual(row.blocked,[],mode+' '+row.viewport+': '+JSON.stringify(row.bounds))
    return row
  }
  const {p,c}=await phonePage()
  // Real discovered City pass: normal drive, pause, then arrange the drive
  // HUD (not a synthetic screen created from the main menu).
  await click(p,'city')
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await click(p,'cityStop');await click(p,'passView')
  await p.locator('#passList button').filter({hasText:'Cloud Orchard'}).evaluate(n=>n.click())
  await click(p,'passSummit')
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city?.pass==='Cloud Orchard'&&document.getElementById('hud').classList.contains('passDash'))
  async function settle(p){await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))}
  for(const [width,height] of [[414,896],[896,414],[390,844]]){
    await p.setViewportSize({width,height});await settle(p)
    const r=await geometry(p,'Cloud Orchard',false)
    for(const id of ['cityStop','descentChip','restartClimb','left','gas'])assert(r.bounds[id],id+' missing in real City pass')
  }
  await click(p,'pause');await click(p,'viewTab');await click(p,'arrangeViewHud')
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});await settle(p)
    for(const id of ['downhill','city-pass']){
      // The editor previews all connected controls even when the real drive
      // is solo. Fill representative live copy from a populated timing card,
      // including the floating feedback badge, without contacting any peer.
      await p.evaluate(()=>{
        const e=id=>document.getElementById(id)
        e('angleMeter').hidden=false
        const badge=e('angleMeter').querySelector('.cleanDrift')
        badge.hidden=false;badge.textContent='Build speed'
        e('descentChip').querySelector('strong').textContent='382 pts'
        for(const n of e('descentChip').querySelectorAll('div span b'))n.textContent='22,779'
        for(const n of e('descentChip').querySelectorAll('div em'))n.textContent='1:05.615'
        e('rideSocial').querySelector('span').textContent='Global · Host'
        e('radioGesture').classList.add('withStation')
      })
      await layer(p,id);await settle(p)
      const r=await geometry(p,id,true)
      for(const key of ['descentChip','restartClimb','rideSocial','radioGesture','cleanDrift',...(id==='city-pass'?['cityRadar','streetDuel']:['rosterToggle'])])assert(r.bounds[key],key+' missing in editor')
    }
  }
  await p.keyboard.press('Escape')
  const rows=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')||'{}').hudLayouts??{})
  assert.deepEqual(await rows(),{},'Preview/cancel must not seed a new layout')
  await c.close()
  // A deliberately placed invite/radar must stay exactly where the user
  // put it (even in an area the automatic pass layout would avoid).
  const key='shared-city-pass/touch-tall'
  const layouts={[key]:{streetDuel:[.30,.20],cityRadar:[.52,.68],_sizes:{streetDuel:110}}}
  const custom=await phonePage(layouts)
  await click(custom.p,'settings');await click(custom.p,'viewTab');await click(custom.p,'arrangeViewHud')
  await layer(custom.p,'city-pass');await settle(custom.p)
  for(const id of ['streetDuel','cityRadar']){
    const b=await custom.p.locator('#'+id).boundingBox(),[x,y]=layouts[key][id]
    assert(Math.abs(b.x+b.width/2-x*414)<2&&Math.abs(b.y+b.height/2-y*896)<2,id+' moved from its saved center')
  }
  assert(Math.abs(await custom.p.locator('#streetDuel').evaluate(n=>parseFloat(getComputedStyle(n).scale))-1.1)<.01)
  await custom.p.keyboard.press('Escape')
  assert.deepEqual(await custom.p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).hudLayouts),layouts)
  console.log('Saved radar and invite centers unchanged; 110% invite retained; opening/cancelling created no layout row.')
  await custom.c.close();assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
