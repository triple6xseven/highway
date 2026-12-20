import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
server.middlewares.use('/__orbit_overlay',(_req,res)=>{
  res.setHeader('content-type','text/html')
  res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><button id="outside">Old app</button>
    <script type="module">
    import {makeOrbitOverlay} from '/src/orbit-pass/overlay.js'
    const ready={status:'ready',hearts:3,elapsed:0,checkpoint:0,s:0}
    const drives={status:'drive',hearts:3,elapsed:0,checkpoint:0,s:0}
    window.events=[]
    window.borrowed=0
    document.querySelector('#outside').focus()
    window.addEventListener('keydown',()=>window.borrowed++)
    window.overlay=makeOrbitOverlay({length:688,start(){events.push('start');overlay.update(drives)},
      retry(){events.push('retry');overlay.update(ready)},leave(){events.push('leave');overlay.destroy()}})
    </script>`)
})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]+'__orbit_overlay'
  browser=await chromium.launch()
  const work=async opts=>{
    const context=await browser.newContext(opts)
    const page=await context.newPage()
    const issues=[]
    page.on('pageerror',err=>issues.push(err.message))
    await page.goto(url)
    await page.waitForFunction(()=>window.overlay?.input)
    return {context,page,issues}
  }
  const input=(steer=0,throttle=0,brake=0,jump=false)=>({steer,throttle,brake,jump})
  {
    const {context,page,issues}=await work({viewport:{width:1280,height:800}})
    const key=page.keyboard,overlay=()=>page.evaluate(()=>overlay.input())
    const menu=page.getByRole('dialog',{name:'Orbital Gauntlet'})
    await menu.getByRole('button',{name:'Start run'}).waitFor()
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Start run')
    await key.press('Shift+Tab')
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Return to City')
    await key.press('Tab')
    await key.press('Space')
    assert.deepEqual(await page.evaluate(()=>events),['start'])
    await key.down('ArrowLeft')
    await key.down('KeyW')
    await key.down('Space')
    assert.deepEqual(await overlay(),input(-1,1,0,true))
    await key.down('KeyS')
    assert.deepEqual(await overlay(),input(-1,0,1,true))
    await page.evaluate(()=>dispatchEvent(new Event('blur')))
    assert.deepEqual(await overlay(),input())
    for(const k of ['ArrowLeft','KeyW','Space','KeyS'])await key.down(k)
    assert.deepEqual(await overlay(),input(),'autorepeat must not restore revoked controls')
    for(const k of ['ArrowLeft','KeyW','Space','KeyS'])await key.up(k)
    await key.down('KeyW')
    assert.deepEqual(await overlay(),input(0,1))
    await key.up('KeyW')
    await page.evaluate(()=>overlay.update({status:'drive',hearts:2,checkpoint:1,s:270,elapsed:47.42}))
    assert.equal(await menu.getByRole('img',{name:'2 of 3 lives remaining'}).count(),1)
    assert.equal(await page.locator('.orbitClock').innerText(),'0:47.4')
    assert.equal(await page.locator('.orbitCheckpoint').innerText(),'Safe pad 02')
    await page.evaluate(()=>overlay.update({status:'failed',hearts:0,checkpoint:1,s:287,elapsed:49}))
    await menu.getByRole('heading',{name:'Run over'}).waitFor()
    await menu.getByRole('button',{name:'Retry'}).click()
    await menu.getByRole('button',{name:'Start run'}).waitFor()
    await key.press('Enter')
    await page.evaluate(()=>overlay.update({status:'finished',hearts:1,checkpoint:2,s:688,elapsed:74.8}))
    await menu.getByRole('heading',{name:'Run complete'}).waitFor()
    assert.match(await page.locator('.orbitSummary').innerText(),/1:14\.8/)
    await key.press('Escape')
    assert.equal(await menu.count(),0)
    assert.equal(await page.evaluate(()=>document.activeElement.id),'outside')
    assert.deepEqual(await page.evaluate(()=>events),['start','retry','start','leave'])
    const baseline=await page.evaluate(()=>borrowed)
    await key.press('ArrowLeft')
    assert.equal(await page.evaluate(()=>borrowed),baseline+1,'Detached stage kept intercepting the normal game')
    assert.deepEqual(await overlay(),input())
    assert.deepEqual(issues,[])
    await context.close()
  }
  {
    const {context,page,issues}=await work({viewport:{width:320,height:568},hasTouch:true,isMobile:true})
    const start=page.getByRole('button',{name:'Start run'})
    await start.tap()
    const med=()=>page.evaluate(()=>({
      controls:[...document.querySelectorAll('[data-orbit-control]')].map(button=>{
        const {left,right,top,bottom,width,height}=button.getBoundingClientRect()
        return [left,right,top,bottom,width,height,button.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))]
      })
    }))
    for(const [width,height] of [[320,568],[667,375],[390,844]]){
      await page.setViewportSize({width,height})
      const {controls}=await med()
      assert.equal(controls.length,5)
      assert(controls.every(([l,r,t,b,w,h,top])=>l>=0&&t>=0&&r<=width&&b<=height&&w>=44&&h>=44&&top))
    }
    const cdp=await context.newCDPSession(page)
    const point=async(name,id)=>{
      const box=await page.locator('[data-orbit-control="'+name+'"]').boundingBox()
      return {id,x:box.x+box.width/2,y:box.y+box.height/2}
    }
    const [left,jump]=await Promise.all([point('left',1),point('jump',2)])
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left,jump]})
    assert.deepEqual(await page.evaluate(()=>overlay.input()),input(-1,1,0,true))
    await page.keyboard.down('KeyW')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
    assert.deepEqual(await page.evaluate(()=>overlay.input()),input(0,1),'touch cancel must not revoke a real keyboard hold')
    await page.keyboard.up('KeyW')
    assert.deepEqual(await page.evaluate(()=>overlay.input()),input())
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[jump]})
    assert.deepEqual(await page.evaluate(()=>overlay.input()),input(0,1,0,true))
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.deepEqual(await page.evaluate(()=>overlay.input()),input())
    await page.getByRole('button',{name:'Exit'}).tap()
    assert.deepEqual(await page.evaluate(()=>events),['start','leave'])
    assert.deepEqual(issues,[])
    await context.close()
  }
  console.log('Orbital overlay: focus, keyboard, touch chords, cancel/blur, all HUD states, 3 mobile sizes, and clean return.')
}finally{
  await browser?.close()
  await server.close()
}
