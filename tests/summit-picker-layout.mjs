// Real packaged menu, native touch and keyboard. No music, network game writes,
// or render benchmark: scene raster submission is suppressed to isolate DOM layout.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
const root=resolve(args.root||fileURLToPath(new URL('../',import.meta.url)))
const out=args.out&&resolve(args.out),measureOnly=args.measure==='true'
if(out)await mkdir(out,{recursive:true})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const sizes=[{width:1194,height:552,cols:5,minVisible:15,phone:true},
    {width:896,height:414,cols:4,minVisible:12,phone:true},
    {width:568,height:320,cols:3,minVisible:6,phone:true},
    {width:320,height:568,cols:2,minVisible:8,phone:true},
    {width:1280,height:720,cols:5,minVisible:17,phone:false}]
  let expectedIds
  for(const [index,s] of sizes.entries()){
    const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
    const viewport={width:s.width,height:s.height},key=s.width+'x'+s.height
    const ctx=await browser.newContext({...s.phone&&phone,viewport,screen:viewport,deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[],writes=[]
    await ctx.route('**/*',r=>{
      const req=r.request()
      if(req.method()!=='GET')writes.push(req.method()+' '+new URL(req.url()).pathname)
      return new URL(req.url()).origin===origin&&req.method()==='GET'&&req.resourceType()!=='media'?r.continue():r.abort()
    })
    await ctx.routeWebSocket('**/*',socket=>socket.close())
    await ctx.addInitScript(phone=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      if(phone)Object.defineProperty(navigator,'standalone',{value:true})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true,track:'classic',quality:'eco',view:'chase',control:phone?'touch':'keyboard',graphics:{target:'30',adaptiveQuality:false,resolution:80}}))
      for(const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(api)
        for(const m of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer'])
          if(typeof api.prototype[m]==='function')api.prototype[m]=()=>{}
    },s.phone)
    try{
      const page=await ctx.newPage();page.setDefaultTimeout(45000)
      page.on('pageerror',err=>errors.push(err.message))
      await page.goto(url)
      await page.waitForFunction(()=>window.highwayReport?.().phase==='menu'&&!document.querySelector('#arcade').disabled)
      const activate=(locator,options)=>s.phone?locator.tap(options):locator.click(options)
      await activate(page.locator('#downhill'))
      const modal=page.locator('#summits'),list=modal.locator(':scope>div')
      const cards=list.locator('button[data-route-id]'),header=modal.locator('header'),nav=modal.locator('nav')
      await modal.waitFor({state:'visible'})
      const capture=()=>modal.evaluate(e=>{
        const grid=e.querySelector(':scope>div'),rect=el=>{
          const b=el.getBoundingClientRect()
          return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}
        }
        const hit=el=>{
          const b=rect(el);return el.contains(document.elementFromPoint(b.x+b.w/2,b.y+b.h/2))
        }
        const routes=[...grid.querySelectorAll('button[data-route-id]')]
        return {panel:rect(e),grid:rect(grid),cols:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
          panelOverflow:[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight],
          gridOverflow:[grid.scrollWidth-grid.clientWidth,grid.scrollHeight-grid.clientHeight],
          visibleRoutes:routes.filter(hit).length,ids:routes.map(r=>r.dataset.routeId),
          header:rect(e.querySelector('header')),nav:rect(e.querySelector('nav')),
          controls:[...e.querySelectorAll('header button,nav button')].map(hit),
          routeWidths:routes.map(r=>rect(r).w),routeHeights:routes.map(r=>rect(r).h)}
      })
      const first=await capture()
      if(out)await page.screenshot({path:join(out,key+'.png')})
      if(measureOnly){console.log(key,JSON.stringify(first));continue}
      assert.equal(first.cols,s.cols,key+' route columns')
      assert.ok(first.visibleRoutes>=s.minVisible,key+' accessible initial route cards: '+first.visibleRoutes)
      assert.ok(first.panel.x>=0&&first.panel.right<=s.width+.5&&first.panel.y>=0&&first.panel.bottom<=s.height+.5,key+' dialog fits viewport')
      assert.deepEqual(first.panelOverflow,[0,0],key+' dialog must not own scroll')
      assert.equal(first.gridOverflow[0],0,key+' no horizontal route scroll')
      assert.ok(first.controls.every(Boolean),key+' direction and close reachable')
      assert.ok(first.ids.length>=17&&new Set(first.ids).size===first.ids.length,key+' every distinct route is present')
      expectedIds??=first.ids;assert.deepEqual(first.ids,expectedIds,key+' preserve route identity/order')
      assert.ok(first.routeWidths.every(w=>w>=90)&&first.routeHeights.every(h=>h>=44),key+' route hit areas')
      const side=nav.locator(index%2?'[data-side="-1"]':'[data-side="1"]'),direction=index%2?-1:1
      await activate(side);assert.equal(await side.getAttribute('aria-pressed'),'true')
      // A native touch pan beginning on a route card scrolls the route grid,
      // not the modal/header and not the game. Keep controls reachable.
      if(s.phone&&first.gridOverflow[1]>0){
        const cdp=await ctx.newCDPSession(page),{x,y,w,h}=first.grid
        const px=x+w/4,py=y+h-22,dist=Math.min(105,h-44)
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:px,y:py,id:1}]})
        for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px,y:py-dist*i/5,id:1}]})
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await page.waitForFunction(()=>document.querySelector('#summits>div').scrollTop>0)
        assert.ok((await capture()).controls.every(Boolean),key+' direction/close remain reachable after touch pan')
        await cdp.detach()
      }
      // Every card is a real actionable target, even beyond the initial grid viewport.
      // Check trusted browser hit-testing (trial tap/click), not a direct handler call.
      for(const card of await cards.all())await activate(card,{trial:true})
      const last=await capture()
      assert.ok(last.controls.every(Boolean),key+' route scroll must not hide close/direction')
      assert.deepEqual(last.header,first.header,key+' immutable header when scrolling')
      assert.deepEqual(last.nav,first.nav,key+' immutable direction bar when scrolling')
      // On desktop, native Tab focuses all route cards in DOM order and scrolls
      // each into view. Escape dismisses the modal without launching a route.
      if(!s.phone){
        await header.locator('button').focus()
        for(let i=0;i<2;i++)await page.keyboard.press('Tab')
        for(const id of first.ids){
          await page.keyboard.press('Tab')
          assert.equal(await page.evaluate(()=>document.activeElement?.dataset.routeId),id,key+' keyboard route order')
        }
        await page.keyboard.press('Escape');await modal.waitFor({state:'detached'})
        await activate(page.locator('#downhill'));await modal.waitFor({state:'visible'})
        await activate(side)
      }
      // Real selection from varied positions, including last row, must start
      // the selected route with the selected direction in the normal game.
      const chosen=cards.nth(index===0||index===2?first.ids.length-1:index===3?Math.floor(first.ids.length/2):0)
      const routeId=await chosen.getAttribute('data-route-id')
      const routeName=(await chosen.innerText()).split('\n')[0].trim()
      await activate(chosen)
      await page.waitForFunction(([name,direction])=>{
        const r=highwayReport();return r.phase==='drive'&&r.course?.name===name&&r.course?.direction===direction
      },[routeName,direction])
      assert.deepEqual(errors,[]);assert.deepEqual(writes,[])
      console.log(key,JSON.stringify({cols:first.cols,visibleRoutes:first.visibleRoutes,count:first.ids.length,panel:first.panel,
        panelOverflow:first.panelOverflow,gridOverflow:first.gridOverflow,allRoutesActionable:true,selected:{routeId,routeName,direction}}))
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close()}
