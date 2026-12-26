import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium,webkit,devices} from 'playwright'

// Exercise the real editor, native inputs and actual UI scale styles. No
// graphics renderer is needed. Browser emulation is not a physical iPhone.
const names=['vinyl','vinyl-lab','vinyl-book','dialog-session','paint']
const css=['style','viewport','vinyl-lab','interface-size']
const modules=new Set(names.map(n=>'/src/'+n+'.js'))
const styles=new Set(css.map(n=>'/src/'+n+'.css'))
const server=createServer(async(req,res)=>{
  if(modules.has(req.url)||styles.has(req.url)){
    res.writeHead(200,{'content-type':modules.has(req.url)?'text/javascript':'text/css'})
    const file=await readFile(new URL('..'+req.url,import.meta.url),'utf8')
    res.end(styles.has(req.url)?file.replace(/^@import.*$/gm,''):file)
  }else if(req.url==='/'){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8'})
    res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
      css.map(n=>'<link rel="stylesheet" href="/src/'+n+'.css">').join('')+
      '<main id="garage"><button id="garageVinyl">Open studio</button></main>')
  }else{res.writeHead(404);res.end()}
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const mode=process.env.VINYL_ENGINE??'chromium'
assert(['chromium','webkit'].includes(mode))
const engine=mode==='webkit'?webkit:chromium
const browser=await engine.launch(mode==='webkit'?{executablePath:process.env.WEBKIT_EXECUTABLE||undefined}:
  {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-accelerated-2d-canvas']})
try{
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max']
  for(const viewport of [{width:896,height:414},{width:414,height:896}]){
    const context=await browser.newContext({...phone,viewport,deviceScaleFactor:1})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    await page.evaluate(async()=>{
      const {vinylLab}=await import('/src/vinyl-lab.js')
      const variant=7,tune={paint:0}
      const saved={variant,tunes:{[variant]:tune}}
      const edit=vinylLab(saved,{},()=>{},()=>{})
      document.querySelector('#garageVinyl').onclick=edit
      window.qa={tune}
    })
    const editor=page.locator('#vinylLab'),field=editor.locator('[data-do=type]'),action=k=>editor.locator('[data-do='+k+']')
    const open=()=>page.locator('#garageVinyl').tap()
    await open()
    await action('text').tap()
    await field.tap()
    assert.equal(await field.evaluate(e=>document.activeElement===e),true)
    const result=[]
    const measure=()=>field.evaluate(input=>{
      const root=document.documentElement,pane=input.closest('section')
      const font=parseFloat(getComputedStyle(input).fontSize),zoom=parseFloat(getComputedStyle(pane).zoom)||1
      const touch=[]
      for(let node=input;node;node=node.parentElement){
        touch.push({id:node.id||node.dataset.do||node.tagName,action:getComputedStyle(node).touchAction})
      }
      const rect=input.getBoundingClientRect()
      return {coarse:matchMedia('(pointer:coarse)').matches,scale:root.dataset.interfaceSize||'100',font,zoom,
        effective:font*zoom,height:rect.height,touch,viewport:visualViewport?.scale||1}
    })
    for(const scale of [80,85,90,95,100,105,110]){
      await page.evaluate(scale=>{
        const root=document.documentElement
        if(scale===100){delete root.dataset.interfaceSize;root.style.removeProperty('--interface-scale')}
        else{root.dataset.interfaceSize=String(scale);root.style.setProperty('--interface-scale',String(scale/100))}
      },scale)
      result.push(await measure())
    }
    let pinch
    if(mode==='chromium'){
      const cdp=await context.newCDPSession(page)
      await field.evaluate(input=>input.blur())
      await page.evaluate(()=>{delete document.documentElement.dataset.interfaceSize;document.documentElement.style.removeProperty('--interface-scale')})
      await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5})
      const gesture=await page.evaluate(()=>{
        const view=visualViewport,box=document.querySelector('#vinylLab header').getBoundingClientRect()
        const left=Math.max(view.offsetLeft,box.left),right=Math.min(view.offsetLeft+view.width,box.right)
        const top=Math.max(view.offsetTop,box.top),bottom=Math.min(view.offsetTop+view.height,box.bottom)
        return {x:(left+right)*.5,y:(top+bottom)*.5,radius:Math.min(70,(right-left)/2-4),visible:right-left>145&&bottom>top+10,scale:view.scale}
      })
      assert(gesture.visible,'zoomed studio header contains two valid touch points')
      assert(await page.evaluate(({x,y,radius})=>[-radius,radius].every(d=>
        document.elementFromPoint(x+d,y)?.closest('#vinylLab header')),gesture),'pinch targets the actual editor header, not the sticker canvas')
      const {x,y,radius}=gesture
      const send=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d==null?[]:
        [{x:x-d,y,id:11},{x:x+d,y,id:22}]})
      await send('touchStart',radius)
      for(const ratio of [.91,.81,.72,.64,.54,.44,.34]){
        await send('touchMove',radius*ratio);await page.waitForTimeout(30)
      }
      await send('touchEnd',null)
      await page.waitForTimeout(300)
      pinch={before:gesture.scale,after:await page.evaluate(()=>visualViewport.scale)}
      await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1})
    }
    console.log(JSON.stringify({mode,viewport,result,pinch}))
    if(process.env.VINYL_BASELINE==='1'){await context.close();continue}
    if(pinch)assert(pinch.after<=1.05,'native pinch-out is available after page magnification')
    for(const row of result){
      assert(row.effective>=17.9,'the laid-out text stays comfortably above the iOS 16 px focus threshold')
      assert(row.height>=43.5,'editable field is a comfortable native touch target')
      assert(row.touch.every(({action})=>action==='auto'||action==='manipulation'||action.includes('pinch-zoom')),
        'the input and its ancestors must not suppress a native pinch-out: '+JSON.stringify(row.touch))
    }
    assert.equal(await editor.locator('[data-do=sheet]').evaluate(c=>getComputedStyle(c).touchAction),'none',
      'direct decal placement still owns its surface')
    // Simulate the visual-only reduction used by an on-screen keyboard.
    // Real software keyboard geometry is not available in headless engines.
    await field.tap()
    const keyboard=await page.evaluate(()=>{
      const vp=visualViewport,panel=document.querySelector('#vinylLab'),field=panel.querySelector('[data-do=type]'),pane=field.closest('section')
      const scroll=panel.querySelector('[data-do=scroll]'),resize=()=>vp.dispatchEvent(new Event('resize'))
      const height=Math.min(250,innerHeight-100),offsetTop=20
      Object.defineProperty(vp,'height',{configurable:true,value:height})
      Object.defineProperty(vp,'offsetTop',{configurable:true,value:offsetTop})
      resize()
      const a=pane.getBoundingClientRect(),b=field.getBoundingClientRect(),c=scroll.getBoundingClientRect()
      const result={height,offsetTop,pane:[a.top,a.bottom],field:[b.top,b.bottom],scroll:[c.top,c.bottom],active:panel.hasAttribute('data-text-keyboard')}
      field.blur()
      result.staysUntilRetraction=panel.hasAttribute('data-text-keyboard')
      delete vp.height;delete vp.offsetTop
      resize()
      result.restored=!panel.hasAttribute('data-text-keyboard')
      return result
    })
    console.log(JSON.stringify({mode,viewport,keyboard}))
    assert(keyboard.active&&keyboard.staysUntilRetraction&&keyboard.restored)
    assert(keyboard.pane[0]>=keyboard.offsetTop&&keyboard.pane[1]<=keyboard.height+keyboard.offsetTop+1)
    assert(keyboard.field[0]>=keyboard.scroll[0]-1&&keyboard.field[1]<=keyboard.scroll[1]+1,
      'the focused input must stay in the scrollable visible editor body')
    await field.tap()
    await field.fill('Afterglow')
    await field.press('End')
    await page.keyboard.type(' 7')
    assert.equal(await field.inputValue(),'Afterglow 7')
    await field.press('Enter')
    assert(!await field.evaluate(input=>document.activeElement===input))
    assert.equal(await field.inputValue(),'Afterglow 7')
    await action('save').tap()
    await editor.waitFor({state:'hidden'})
    assert(await page.locator('#garage').isVisible())
    await open()
    assert.equal(await field.inputValue(),'Afterglow 7','the stored design must survive closing and reopening')
    // A final IME update can still be composing when the user confirms.
    // Reproduce the final field value without a committed input event.
    await field.tap()
    await field.evaluate(input=>{
      input.value='Afterglow 77'
      input.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,data:'7'}))
    })
    await action('save').tap()
    await editor.waitFor({state:'hidden'})
    await open()
    assert.equal(await field.inputValue(),'Afterglow 77','native field value is retained even if the last IME event was not committed')
    await field.fill('Unsaved draft')
    await action('cancel').tap()
    await action('cancel').tap()
    await editor.waitFor({state:'hidden'})
    await open()
    assert.equal(await field.inputValue(),'Afterglow 77','Cancel discards only the unsaved draft')
    await action('stickers').tap()
    const gallery=action('scroll')
    const scroll=await gallery.evaluate(node=>{
      const r=node.getBoundingClientRect()
      return {x:r.left+r.width*.5,y:r.top+r.height*.8,h:r.height,max:node.scrollHeight-node.clientHeight}
    })
    assert(scroll.max>40,'must test an actually overflowing sticker list')
    if(mode==='chromium'){
      const cdp=await context.newCDPSession(page)
      const point={id:61,x:scroll.x,y:scroll.y}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
      for(const ratio of [.1,.2,.3,.4,.5,.6]){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-scroll.h*ratio}]})
        await page.waitForTimeout(35)
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else{
      // WPE mobile emulation exposes trusted taps but not native wheels or
      // CDP gesture sequences. Verify scrollable extent and pinch/pan CSS.
      assert(await gallery.evaluate(node=>getComputedStyle(node).touchAction.includes('pan-y')))
      await gallery.evaluate(node=>{node.scrollTop=100})
    }
    await page.waitForFunction(()=>document.querySelector('[data-do=scroll]').scrollTop>20)
    const scrolled=await gallery.evaluate(node=>node.scrollTop)
    console.log(JSON.stringify({mode,viewport,scrolled,scrollInput:mode==='chromium'?'trusted touch swipe':'scroll extent (no native swipe API)'}))
    assert.deepEqual(errors,[])
    await context.close()
  }
}finally{await browser.close();await new Promise(ok=>server.close(ok))}
