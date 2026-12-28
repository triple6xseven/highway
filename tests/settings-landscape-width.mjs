// A real built Settings screen from an emulated phone. The baseline can be
// replayed with SETTINGS_CONTROL=/path/to/original/checkout and --report.
// This measures DOM layout and reachability, not native iOS or GPU speed.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
const root=process.env.SETTINGS_CONTROL||fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
const report=process.argv.includes('--report')
try{
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,screen:{width:896,height:414},viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'standalone',{value:true});Object.defineProperty(navigator,'onLine',{value:false});Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({control:'thumb',muted:true,quality:'eco',quickMode:'solo',graphics:{adaptiveQuality:false,aa:'none',target:'30',scale:60}}))
  })
  const p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  const tap=sel=>p.locator(sel).tap()
  // Exercise active-state CSS deterministically. On Chromium touch,
  // :active can outlive tap() while its transition recovers. Force the
  // pseudo-state, without sleeping or disabling press animations.
  async function pressedBounds(selector){
    const session=await context.newCDPSession(p),target=p.locator(selector)
    try{
      await session.send('DOM.enable');await session.send('CSS.enable')
      const {root}=await session.send('DOM.getDocument')
      const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector})
      await session.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['active']})
      const held=await target.evaluate(async el=>{
        // Force style resolution before querying its transition list.
        getComputedStyle(el).transform
        await Promise.all(el.getAnimations().map(anim=>anim.finished.catch(()=>{})))
        const b=el.getBoundingClientRect()
        return {w:b.width,h:b.height,transform:getComputedStyle(el).transform}
      })
      await session.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]})
      return held
    }finally{await session.detach()}
  }
  await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0);await tap('#settings')
  for(const [width,height,scale] of [[568,320,100],[667,375,100],[780,360,110],[896,414,100],[896,414,80],[896,414,110],[1194,500,100],[390,844,100]]){
    await p.setViewportSize({width,height});await tap('#viewTab')
    const slider=p.locator('#interfaceScale');await slider.focus();await slider.press(scale===110?'End':'Home')
    if(scale===100)for(let i=0;i<4;i++)await slider.press('ArrowRight')
    // The test uses the real preference handlers. They reflow on change,
    // not every frame, and the stage itself must not zoom.
    await p.waitForFunction(scale=>Number(document.documentElement.dataset.interfaceSize||100)===scale,scale)
    if(!report&&(width===568||width===896))for(const selector of ['#driveTab','#close']){
      const held=await pressedBounds(selector)
      console.log(JSON.stringify({width,height,scale,selector,active:held}))
      assert(held.h>=43.5&&held.w>=43.5,JSON.stringify({width,height,scale,selector,held}))
    }
    const rows={width,height,scale,tabs:{}}
    for(const tab of ['drive','controls','camera','view','sound','help']){
      await tap(`#${tab}Tab`)
      const data=await p.evaluate(tab=>{
        const get=id=>document.getElementById(id),body=get('optionBody'),panel=get('options'),page=get(tab+'Page'),bounds=el=>el.getBoundingClientRect()
        body.scrollTop=0;const pr=bounds(panel),br=bounds(body),tr=bounds(get('optionTabs')),cr=bounds(get('close'))
        const first=tab==='controls'?get('touchControls'):page
        const col=getComputedStyle(first).gridTemplateColumns.split(' ').map(Number.parseFloat)
        const tabs=[...get('optionTabs').children].map(el=>{const b=bounds(el);return {w:b.width,h:b.height,hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}})
        return {sections:[...first.children].filter(e=>!e.hidden).map(e=>[e.id||e.tagName,Math.round(bounds(e).width),Math.round(bounds(e).height),Math.round(bounds(e).y-br.y)]),panel:[pr.x,pr.y,pr.width,pr.height],body:[br.width,br.height],overflow:body.scrollWidth-body.clientWidth,scroll:Math.max(0,body.scrollHeight-body.clientHeight),sameRow:Math.abs((tr.y+tr.height/2)-(cr.y+cr.height/2))<4,columns:col.length,tabs}
      },tab)
      rows.tabs[tab]={...data,tabs:data.tabs.map(t=>[Math.round(t.w),Math.round(t.h),t.hit])}
      if(!report){
        assert(data.overflow<=1,JSON.stringify({width,height,scale,tab,data}))
        assert(data.panel[0]>=-.5&&data.panel[0]+data.panel[2]<=width+.5)
        assert(data.tabs.every(t=>t.hit),JSON.stringify({width,height,scale,tab,data}))
        if(width>=550){
          assert(data.columns>=2,tab+' should use available side-by-side space')
          assert(data.panel[2]>=Math.min(900*scale/100,width-32),JSON.stringify({width,height,scale,tab,data}))
          assert(data.tabs.every(t=>t.h>=43.5),JSON.stringify({width,height,scale,tab,data}))
          if(width>=850&&tab==='view')assert(data.columns===3,JSON.stringify({width,height,scale,tab,data}))
          if(width>=660)assert(data.sameRow,JSON.stringify({width,height,scale,tab,data}))
        }else assert.equal(data.columns,1)
      }
      if(process.env.SETTINGS_SCREENSHOT&&scale===100&&tab==='view')await p.screenshot({animations:'disabled',path:process.env.SETTINGS_SCREENSHOT+'-'+width+'.png'})
      if(tab==='view'){
        for(const sel of ['#quality [data-value=ultra]','#arrangeViewHud','#interfaceScale','#meterCap','#renderOptions summary']){
          const el=p.locator(sel);if(!await el.isVisible())continue;await el.scrollIntoViewIfNeeded()
          const r=await el.evaluate(e=>{const b=e.getBoundingClientRect(),body=document.getElementById('optionBody').getBoundingClientRect();return {w:b.width,h:b.height,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),inside:b.x>=body.x-.9&&b.right<=body.right+.9&&b.y>=body.y-.9&&b.bottom<=body.bottom+.9}})
          if(!report)assert(r.hit&&r.inside&&r.w>=43.5,JSON.stringify({width,height,scale,sel,r}))
        }
        const details=p.locator('#renderOptions')
        if(!await details.evaluate(e=>e.open))await tap('#renderOptions > summary')
        const expanded=await p.evaluate(()=>{const body=document.getElementById('optionBody');return body.scrollWidth-body.clientWidth})
        if(!report)assert(expanded<=1,JSON.stringify({width,height,scale,expanded}))
        if(await details.evaluate(e=>e.open))await tap('#renderOptions > summary')
      }
    }
    console.log(JSON.stringify(rows))
  }
  // Once actually driving, the same Settings panel gains its footer.
  // Exercise pause and confirm the footer remains outside the scroll body.
  await p.setViewportSize({width:896,height:414});await tap('#close');await tap('#arcade')
  await p.waitForFunction(()=>window.highwayReport?.().phase==='drive');await tap('#pause');await tap('#viewTab')
  if(!report){
    const held=await pressedBounds('#resume')
    console.log(JSON.stringify({activeResume:held}))
    assert(held.h>=43.5&&held.w>=43.5,JSON.stringify(held))
  }
  const pause=await p.evaluate(()=>{
    const body=document.getElementById('optionBody').getBoundingClientRect(),footer=document.getElementById('pauseButtons'),r=footer.getBoundingClientRect(),turn=document.getElementById('turnPass'),hidden=turn.hidden
    function measure(){return {overflow:footer.scrollWidth-footer.clientWidth,bodyBottom:body.bottom,footerTop:r.top,actions:[...footer.querySelectorAll('button:not([hidden])')].map(e=>{const b=e.getBoundingClientRect();return {id:e.id,w:b.width,h:b.height,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}})}}
    const normal=measure();turn.hidden=false;const optional=measure();turn.hidden=hidden;return [normal,optional]
  })
  if(!report)for(const data of pause){assert(data.overflow<=1&&data.footerTop>=data.bodyBottom-.8);assert(data.actions.every(e=>e.hit&&e.w>=43.5&&e.h>=43.5),JSON.stringify(data))}
  console.log(JSON.stringify({pause}));await tap('#resume');await p.waitForFunction(()=>window.highwayReport?.().phase==='drive')
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
