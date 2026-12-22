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
      ['left','right','brake','gas','handbrake','nitro'].map(id=>'<button id="'+id+'"></button>').join('')+'</div>')
  })}}]})
await server.listen()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage()
  await page.goto(new URL('two-pedals',server.resolvedUrls.local[0]).href)
  await page.evaluate(async()=>{
    const [{City},{createInput},{installGamepad},{padBindings}]=await Promise.all(
      ['/src/city/drive.js','/src/input.js','/src/gamepad.js','/src/pad-controls.js'].map(x=>import(x)))
    const game=new City(8274,31,'pro')
    game.travel('drift',0,{x:-480,z:190,azimuth:0})
    const saved={analog:{}}
    const input=createInput(()=>true,()=>{},()=>{},()=>game.player,()=>'touch',()=>true,()=>false,()=>'pro',saved)
    const phys=installGamepad({saved,save(){},connected(){},action(){},rev(){},garage:()=>false,driving:()=>true,ride:()=>game})
    const controller={index:0,id:'Workshop dual trigger',connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
    const pads=[],binding=padBindings(saved)
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads})
    window.trigger=(gas,brake)=>{
      pads[0]=controller
      for(const [id,value] of [[binding[7],gas],[binding[6],brake]])Object.assign(controller.buttons[id],{value,pressed:!!value})
    }
    window.runs=(n)=>{
      let command
      for(let i=0;i<n;i++){
        phys(performance.now())
        command=input.sample(1/120);game.step(1/120,command)
      }
      const p=game.player,d=p.dynamics
      return {gas:command.throttle,brake:command.brake,body:p.v,spin:d.rearWheel-d.longitudinal,reverse:p.reverse}
    }
    window.reset=()=>game.travel('drift',0,{x:-480,z:190,azimuth:0})
  })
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
}finally{await browser?.close();await server.close()}
