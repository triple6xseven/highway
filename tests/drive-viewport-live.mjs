import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  optimizeDeps:{noDiscovery:true},server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser,ctx
try{
  await server.listen()
  const origin=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 14']
  ctx=await browser.newContext({...phone,viewport:{width:896,height:414},screen:{width:896,height:414},
    serviceWorkers:'block'})
  const p=await ctx.newPage(),session=await ctx.newCDPSession(p),errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  await p.route('**/*',r=>{
    const url=new URL(r.request().url())
    if(url.href===origin)return r.fulfill({contentType:'text/html',body:`<!doctype html>
      <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
      <style>#hud{z-index:2} .scope{position:fixed;inset:0} .scroll{height:250px;overflow:auto;touch-action:pan-y pinch-zoom}
      .spacer{height:1000px}#twoUp{position:fixed;inset:0;margin:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;border:0}
      #pause,#modeButton{position:absolute;top:18px;left:122px;width:80px;height:60px}</style>
      <canvas id="canvas"></canvas><canvas id="dash" hidden></canvas>
      <main id="menu"><button id="modeButton">Menu</button></main>
      <section id="hud" hidden><div id="arrows"><button id="left">Left</button></div>
      <div id="pedals"><button id="gas">Gas</button></div><button id="pause">Pause</button></section>
      <div id="veil" hidden><section class="panel scroll" id="settings"><label>Driver <input id="name"></label>
      <div class="spacer"></div><button id="save">Keep</button></section></div>
      <dialog id="twoUp"><div class="scope duoSide"></div></dialog>
      <script type="module">
        import '/src/style.css';
        import {installViewport} from '/src/viewport.js';
        installViewport();
        window.toMode=mode=>{
          const el=id=>document.getElementById(id);
          el('hud').hidden=mode!=='ride'&&mode!=='rideBehind';
          el('hud').style.pointerEvents=mode==='rideBehind'?'none':'';
          el('menu').hidden=mode!=='menu';
          el('veil').hidden=mode!=='settings';
          const split=el('twoUp');
          if(split.open)split.close();
          if(mode.startsWith('split')){split.dataset.phase=mode==='splitDrive'?'drive':'pause';split.showModal();}
        };
        window.defaultState=(type,id='hud',count=2)=>{
          const target=document.getElementById(id);
          const e=new Event(type,{bubbles:true,cancelable:true});
          Object.defineProperty(e,'touches',{value:Array.from({length:count},()=>({clientX:400,clientY:120}))});
          Object.defineProperty(e,'changedTouches',{value:[{clientX:400,clientY:120}]});
          target.dispatchEvent(e);
          return e.defaultPrevented;
        };
        window.contact=[],window.actions=0;
        for(const name of ['pointerdown','pointerup','pointercancel'])document.addEventListener(name,e=>{
          if(e.isTrusted)window.contact.push([name,e.target.id,e.pointerId]);
        },true);
        document.getElementById('pause').addEventListener('click',()=>window.actions++);
      </script>`})
    return url.origin===new URL(origin).origin?r.continue():r.abort('blockedbyclient')
  })
  const load=async mode=>{
    await p.goto(origin)
    await p.waitForFunction(()=>window.toMode)
    await p.evaluate(m=>toMode(m),mode)
    await p.waitForFunction(()=>visualViewport.scale===1)
  }
  const points=(a,b,y)=>[{x:a,y,id:0},{x:b,y,id:1}]
  const touch=async (type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  async function pinch(){
    await touch('touchStart',points(391,505,205))
    for(let i=1;i<=9;i++)await touch('touchMove',points(391-i*17,505+i*17,205))
    await touch('touchEnd',[])
    return p.evaluate(()=>visualViewport.scale)
  }
  const r={}
  for(const mode of ['menu','ride','rideBehind','settings','splitDrive','splitPause']){
    await load(mode)
    r[mode]=await pinch()
  }
  console.log('Native gesture scales',JSON.stringify(r))
  assert(r.menu>1.3,'Control: real browser pinch-to-zoom works in main menu')
  assert(r.settings>1.3,'Settings still supports native enlargement')
  assert(r.splitPause>1.3,'The split-screen pause panel can still enlarge')
  for(const mode of ['ride','rideBehind','splitDrive'])assert.equal(r[mode],1,mode+' must not zoom')

  // A real zoom can belong to the menu before the road even exists. Merely
  // cancelling future pinch gestures leaves the fixed game at the old scale.
  await load('menu')
  assert(await pinch()>1.3,'Start with a genuine enlarged menu')
  // Keep the zoomed viewport during rotation; Chromium may normalize scale
  // on rotation, so reapply an inherited scale if this device chose to reset.
  await session.send('Emulation.setDeviceMetricsOverride',{width:414,height:896,
    deviceScaleFactor:phone.deviceScaleFactor,mobile:true,screenOrientation:{type:'portraitPrimary',angle:0}})
  await session.send('Emulation.setDeviceMetricsOverride',{width:896,height:414,
    deviceScaleFactor:phone.deviceScaleFactor,mobile:true,screenOrientation:{type:'landscapePrimary',angle:90}})
  if(await p.evaluate(()=>visualViewport.scale)<1.3)
    await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:2})
  assert(await p.evaluate(()=>visualViewport.scale)>1.3,'Zoomed menu survives rotation')
  await p.evaluate(()=>toMode('ride'))
  await p.waitForFunction(()=>Math.abs(visualViewport.scale-1)<.01,null,{timeout:3500})
  assert(await p.evaluate(()=>{
    const v=visualViewport,box=document.querySelector('#gas').getBoundingClientRect()
    return box.right<=v.offsetLeft+v.width+1&&box.bottom<=v.offsetTop+v.height+1
  }),'landscape gas control must fit the actual visible rectangle')
  await p.evaluate(()=>toMode('menu'))
  assert(await pinch()>1.3,'Returning to the menu restores native magnification')

  await load('settings')
  await touch('touchStart',[{x:430,y:300,id:0}])
  for(let i=1;i<=9;i++)await touch('touchMove',[{x:430,y:300-i*20,id:0}])
  await touch('touchEnd',[])
  await p.waitForFunction(()=>document.querySelector('#settings').scrollTop>65)

  await load('ride')
  const fallback=await p.evaluate(()=>[defaultState('touchstart'),defaultState('touchmove'),
    defaultState('touchstart','hud',1),defaultState('touchmove','hud',1),
    defaultState('gesturestart'),defaultState('gesturechange'),
    defaultState('touchstart','pause'),defaultState('touchmove','pause')])
  assert.deepEqual(fallback,[true,true,false,false,true,true,false,true],
    'WebKit fallback blocks pinch motion without canceling a native HUD button’s initial touch')
  const ped=await p.locator('#gas').boundingBox(), left=await p.locator('#left').boundingBox()
  const a={x:Math.round(ped.x+ped.width/2),y:Math.round(ped.y+ped.height/2),id:0}
  const b={x:Math.round(left.x+left.width/2),y:Math.round(left.y+left.height/2),id:1}
  await touch('touchStart',[a])
  await touch('touchStart',[a,b])
  await touch('touchMove',[{...a,y:a.y-4},{...b,y:b.y-4}])
  await touch('touchEnd',[])
  const contacts=await p.evaluate(()=>window.contact)
  for(const id of ['gas','left']){
    assert(contacts.some(([type,target])=>type==='pointerdown'&&target===id),id+' was pressed')
    assert(contacts.some(([type,target])=>type==='pointerup'&&target===id),id+' was released')
  }
  assert(!contacts.some(([type])=>type==='pointercancel'),'steering and accelerator contacts were not cancelled by the browser')
  await p.locator('#pause').tap()
  await p.locator('#pause').tap()
  await p.waitForFunction(()=>window.actions===2)
  assert.equal(await p.evaluate(()=>visualViewport.scale),1)
  await load('menu')
  assert.deepEqual(await p.evaluate(()=>[defaultState('touchmove','menu'),
    defaultState('gesturestart','menu')]),[false,false])
  // Compact landscape tabs (not installed PWA) must retain their native
  // left/right notch clearance even under the <=600px HUD override.
  await load('ride')
  for(const [width,height,left,right] of [[844,390,48,48],[390,844,0,0],
    [568,320,47,0],[320,568,0,0],[568,320,0,47],[667,375,47,0],[844,390,0,47]]){
    await p.setViewportSize({width,height})
    await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{left,right,top:0,bottom:0}})
    const coords=await p.evaluate(()=>{
      const a=document.querySelector('#left').getBoundingClientRect()
      const b=document.querySelector('#gas').getBoundingClientRect()
      return [a.left,b.right,document.documentElement.classList.contains('installed')]
    })
    assert.equal(coords[2],false,'the browser tab must not be forced into installed mode')
    assert(coords[0]>=left&&coords[1]<=width-right,
      `${width}x${height}, insets ${left}/${right}: controls ${coords.slice(0,2)} lie outside the safe area`)
  }
  assert.deepEqual(errors,[])
  console.log('Native pinch blocked only in active gameplay; scroll, zoom, pedal ownership, single touches and button double taps preserved.')
}finally{
  await ctx?.close()
  await browser?.close()
  await server.close()
}
