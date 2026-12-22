// npm run build && node tests/garage-tuning-fit-live.mjs [local preview URL]
// This is a pointer/keyboard geometry gate, not a physical iOS or GPU benchmark.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'

const server=process.argv[2]?null:await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const base=process.argv[2]??server.resolvedUrls.local[0],origin=new URL(base).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})

async function phone(width,height){
  // Start without an existing profile: no earlier tunings, HUD positions or test-only navigation.
  const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    await context.addInitScript(()=>Object.defineProperty(navigator,'onLine',{value:false}))
    const p=await context.newPage(),errors=[]
    p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(String(e)))
    const at=s=>p.locator(s),nav=id=>at('.setupNav [data-page="'+id+'"]'),area=at('.setupScroll')
    // A selector being "visible" is not sufficient. Detect scroll clipping/overlays by
    // sampling the actual hit target and tap physical coordinates without auto-scrolling.
    function hitAreas(nodes){
      return nodes.map(node=>{
        const {left,top,width,height}=node.getBoundingClientRect()
        const points=[[.5,.5],[.22,.5],[.78,.5],[.5,.22],[.5,.78]]
        return {id:node.dataset.page||node.id,width,height,x:left+width/2,y:top+height/2,
          hit:points.every(([u,v])=>{const target=document.elementFromPoint(left+u*width,top+v*height);return target===node||(target&&node.contains(target))})}
      })
    }
    const hitTap=async(el)=>{const [a]=await el.evaluateAll(hitAreas);assert.ok(a?.hit,'control hit target obstructed: '+JSON.stringify(a));await p.touchscreen.tap(a.x,a.y)}
    async function fixedShell(){
      const boxes=await at('.setupNav button,#garageTuning,#select').evaluateAll(hitAreas)
      assert.deepEqual(boxes.map(b=>b.id).sort(),['adjust','garageTuning','parts','quick','saved','select'])
      for(const b of boxes)assert.ok(b.hit&&b.width>=43.5&&b.height>=43.5,b.id+' '+JSON.stringify(b))
      const [x,y]=await area.evaluate(s=>[s.scrollWidth-s.clientWidth,document.querySelector('#carPanels').scrollTop])
      assert.ok(x<=1,'content overflows sideways');assert.equal(y,0,'an outer scroll container moved')
    }
    await p.goto(base);await at('#openGarage').tap();await at('#garageTuning').tap()
    await fixedShell();const initial=await area.evaluate(e=>[e.clientHeight,e.scrollHeight]);assert.equal(await at('.setupSummary').evaluate(e=>e.open),false,'details open on first launch')
    await hitTap(nav('adjust'));await at('#tuneSystem').selectOption('powertrain')
    const range=at('#tuneFittings input[type=range]').first();await range.scrollIntoViewIfNeeded();await range.focus()
    const before=Number(await range.inputValue());await p.keyboard.press('ArrowRight')
    assert.ok(Number(await range.inputValue())>before,'keyboard adjustment lost')
    // Test a real one-finger scroll from text, not the horizontal slider's drag target.
    await area.evaluate(e=>{e.scrollTop=0})
    const a=await area.boundingBox(),x=a.x+a.width-12,y=a.y+a.height-12,travel=Math.min(170,a.height*.66)
    assert.ok(travel>=35,'no usable content viewport')
    const cdp=await context.newCDPSession(p)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-travel*i/5}]});await p.waitForTimeout(20)}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await p.waitForFunction(()=>document.querySelector('.setupScroll').scrollTop>8)
    await fixedShell();await area.evaluate(e=>{e.scrollTop=e.scrollHeight});await fixedShell()
    assert.ok(await area.evaluate(e=>e.scrollTop>0),'did not reach deep content')
    await hitTap(nav('saved'));await at('#setupName').waitFor({state:'visible'})
    assert.equal(await area.evaluate(e=>e.scrollTop),0,'previous section leaked scroll')
    await nav('quick').focus();await p.keyboard.press('Enter')
    assert.equal(await nav('quick').getAttribute('aria-pressed'),'true');await fixedShell()
    assert.deepEqual(errors,[]);console.log('PASS',width+'×'+height,'quick viewport/content (px):',initial.join('/'),'pinned navigation, control hit zones, touch scroll, keyboard, deep-page exit')
  }finally{await context.close()}
}
try{
  for(const [w,h] of [[896,414],[390,844],[667,375],[1195,552]].filter(([w,h])=>!process.env.GARAGE_FIT_SIZE||process.env.GARAGE_FIT_SIZE===w+'x'+h))await phone(w,h)
}finally{await browser.close();await new Promise(r=>server?server.httpServer.close(r):r())}
