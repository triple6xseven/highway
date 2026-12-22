// npm run build && node tests/garage-slider-gesture-live.mjs [local preview URL]
// User-entrypoint test. Vertical/diagonal strokes must not secretly save a tune;
// intentional horizontal strokes preview first and commit once on release.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
const server=process.argv[2]?null:await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const base=process.argv[2]??server.resolvedUrls.local[0],origin=new URL(base).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const c=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await c.routeWebSocket('**/*',s=>s.close())
  await c.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({variant:0,quickMode:'solo',quality:'eco',muted:true,graphics:{adaptiveQuality:false,aa:'none',target:'30'}}))
    window.tuneWrites=0
    const store=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage&&k===key){
        const tune=raw=>raw?JSON.stringify(JSON.parse(raw).tuning?.[0]):undefined
        if(tune(this.getItem(k))!==tune(v))window.tuneWrites++
      }
      return store.call(this,k,v)
    }
  })
  const p=await c.newPage(),errors=[];p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(String(e)))
  const at=s=>p.locator(s),tap=s=>at(s).tap(),area=at('.setupScroll'),range=at('#tuneFine-finalDrive'),cdp=await c.newCDPSession(p)
  await p.goto(base);await tap('#openGarage');await tap('#garageTuning')
  const read=()=>p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('highway.afterglow.v1'));return {saved:JSON.stringify(s.tuning?.[s.variant]),n:window.tuneWrites}})
  for(const [dx,dy] of [[0,-46],[9,-52],[63,-4],[-66,0]]){
    await tap('.setupNav [data-page=quick]');await tap('[data-preset=street]')
    await tap('.setupNav [data-page=adjust]');await at('#tuneSystem').selectOption('powertrain')
    await range.evaluate(e=>e.scrollIntoView({block:'center'}))
    const [before,v,top,val0,active0]=await Promise.all([read(),range.boundingBox(),area.evaluate(e=>e.scrollTop),range.inputValue(),at('#setupActive').textContent()])
    await range.evaluate(e=>{e.dataset.gestureCancelled='0';e.onpointercancel=()=>{e.dataset.gestureCancelled='1'}})
    const x=v.x+v.width*.41,y=v.y+v.height*.57
    assert.ok(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='tuneFine-finalDrive',{x,y}),'starting the swipe on the range itself')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/5,y:y+dy*i/5}]});await p.waitForTimeout(20)}
    const previewValue=Number(await range.inputValue());assert.deepEqual(await read(),before,'durable setup changed before release')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    const vert=Math.abs(dy)>Math.abs(dx),after=await read(),value=Number(await range.inputValue()),scroll=await area.evaluate((e,top)=>e.scrollTop-top,top)
    console.log(vert?'scroll':'tune',dx,dy,'scroll delta',scroll,'preview',previewValue,'end',value,'changed writes',after.n-before.n)
    if(vert){
      assert.equal(await range.getAttribute('data-gesture-cancelled'),'1','native gesture must cancel the slider pointer');assert.ok(scroll>8,'vertical stroke trapped on a slider');assert.deepEqual(after,before,'swipe changed the durable car build')
      assert.equal(value,Number(val0),'cancelled draft left a preview');assert.equal(await at('#setupActive').textContent(),active0)
    }else{
      assert.ok(Math.abs(scroll)<2);assert.equal(Math.sign(previewValue-Number(val0)),Math.sign(dx))
      assert.equal(value,previewValue);assert.equal(after.n-before.n,1);assert.equal(JSON.parse(after.saved).custom.finalDrive,value)
    }
  }
  assert.deepEqual(errors,[]);await c.close()
}finally{await browser.close();await new Promise(r=>server?server.httpServer.close(r):r())}
