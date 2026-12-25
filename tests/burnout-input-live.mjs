// Optional browser smoke: real keyboard events and an independent gas/brake
// buttons on a standard Gamepad API controller, through the shipping controller and City.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'two-pedals',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(!req.url.startsWith('/two-pedals'))return next()
    res.setHeader('content-type','text/html')
    res.end('<div id="padControls" hidden></div><div id="hud"><div id="thumbGuide"></div><div id="stick"></div>'+
      ['left','right','brake','gas','handbrake','nitro','burnout'].map(id=>'<button id="'+id+'"></button>').join('')+'</div>')
  })}}]})
await server.listen()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage({viewport:{width:896,height:414},hasTouch:true})
  await page.goto(new URL('two-pedals',server.resolvedUrls.local[0]).href)
  await page.evaluate(async()=>{
    const [{City},{createInput},{installGamepad},{padBindings}]=await Promise.all(
      ['/src/city/drive.js','/src/input.js','/src/gamepad.js','/src/pad-controls.js'].map(x=>import(x)))
    const game=new City(8274,31,'pro')
    game.travel('drift',0,{x:-480,z:190,azimuth:0})
    const saved={analog:{}}
    let mode='touch'
    const input=createInput(()=>true,()=>{},()=>{},()=>game.player,()=>mode,()=>true,()=>false,()=>'pro',saved,null,null,()=>true)
    const phys=installGamepad({saved,save(){},connected(){},action(){},rev(){},garage:()=>false,driving:()=>true,ride:()=>game})
    const controller={index:0,id:'Workshop dual trigger',connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
    const pads=[],binding=padBindings(saved)
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads})
    window.trigger=(gas,brake,hand=0,steer=0)=>{
      pads[0]=controller
      controller.axes[0]=steer
      for(const [id,value] of [[binding[7],gas],[binding[6],brake],[binding[2],hand]])Object.assign(controller.buttons[id],{value,pressed:!!value})
    }
    window.runs=(n)=>{
      let command,arc=0
      for(let i=0;i<n;i++){
        phys(performance.now())
        command=input.sample(1/120);input.burnout(command);game.step(1/120,command);arc+=game.player.dynamics.yawRate/120
      }
      const p=game.player,d=p.dynamics
      return {gas:command.throttle,brake:command.brake,hand:command.handbrake,body:p.v,spin:d.rearWheel-d.longitudinal,reverse:p.reverse,arc}
    }
    window.mode=id=>mode=id
    window.reset=()=>game.travel('drift',0,{x:-480,z:190,azimuth:0})
  })
  const cdp=await page.context().newCDPSession(page)
  const target=await page.locator('#burnout').boundingBox()
  const touch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[{x:target.x+target.width/2,y:target.y+target.height/2,id:4}]:[]})
  for(const mode of ['touch','thumb']){
    for(const dir of [0,-1,1]){
      await page.evaluate(m=>{window.mode(m);window.reset()},mode)
      if(dir)await page.keyboard.down(dir<0?'ArrowLeft':'ArrowRight')
      await touch('touchStart')
      const held=await page.evaluate(n=>window.runs(n),dir?1200:240)
      assert(held.gas===1&&held.brake===1&&!held.reverse,JSON.stringify(held))
      if(dir)assert(held.arc*dir>2*Math.PI,JSON.stringify(held))
      else assert(held.spin>12&&Math.abs(held.arc)<.02&&held.body<.4,JSON.stringify(held))
      await touch(dir<0?'touchCancel':'touchEnd')
      const end=await page.evaluate(()=>window.runs(1))
      assert.equal(end.brake,0);assert.equal(end.gas,0)
      if(dir)await page.keyboard.up(dir<0?'ArrowLeft':'ArrowRight')
      console.log('Dedicated hold',mode,dir,held)
    }
  }
  await page.evaluate(()=>window.reset())
  await page.keyboard.down('KeyE')
  const shortcut=await page.evaluate(()=>window.runs(240))
  assert(shortcut.gas===1&&shortcut.brake===1&&shortcut.body<.4&&shortcut.spin>12,JSON.stringify(shortcut))
  await page.keyboard.up('KeyE')
  assert.equal((await page.evaluate(()=>window.runs(1))).brake,0)
  await page.evaluate(()=>window.reset())
  for(const kind of ['keyboard','gamepad']){
    if(kind==='keyboard'){
      await page.keyboard.down('KeyW');await page.keyboard.down('KeyS')
    }else{
      await page.evaluate(()=>{window.reset();window.trigger(1,1)})
    }
    const held=await page.evaluate(()=>window.runs(240))
    assert(held.gas===1&&held.brake===1&&held.body<.4&&held.spin>12&&!held.reverse,JSON.stringify(held))
    if(kind==='keyboard')await page.keyboard.up('KeyS')
    else await page.evaluate(()=>window.trigger(1,0))
    const exit=await page.evaluate(()=>window.runs(160))
    assert(exit.gas===1&&exit.brake===0&&exit.body>4,JSON.stringify(exit))
    if(kind==='keyboard')await page.keyboard.up('KeyW')
    console.log(kind,{held,exit})
  }
  for(const kind of ['keyboard','gamepad']){
    await page.evaluate(()=>{window.trigger(0,0);window.reset()})
    if(kind==='keyboard'){
      for(const key of ['KeyW','Space','ArrowLeft'])await page.keyboard.down(key)
    }else await page.evaluate(()=>window.trigger(.95,0,1,-.96))
    const held=await page.evaluate(()=>window.runs(1200))
    assert(held.arc< -2*Math.PI&&held.hand===0&&held.brake===1,JSON.stringify(held))
    if(kind==='keyboard')await page.keyboard.up('Space')
    else await page.evaluate(()=>window.trigger(.95,0,0,-.96))
    const exit=await page.evaluate(()=>window.runs(1))
    assert(exit.gas>.9&&exit.brake===0&&exit.hand===0,JSON.stringify(exit))
    if(kind==='keyboard')for(const key of ['KeyW','ArrowLeft'])await page.keyboard.up(key)
    console.log('Donut gesture',kind,{held,exit})
  }
}finally{await browser?.close();await server.close()}
