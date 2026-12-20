// node tests/gamepad-policy.mjs
// Actual browser policy and shipping input controllers; no physical pad required.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'pad-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(!/^\/pad-fixture\b/.test(req.url))return next()
    res.setHeader('content-type','text/html')
    if(req.url.includes('denied'))res.setHeader('permissions-policy','gamepad=()')
    res.end('<!doctype html><button aria-controls="splitControls">Controls</button><div id="splitControls"></div><div id="padControls"></div>')
  })}}]})
await server.listen()
const [origin]=server.resolvedUrls.local
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
try{
  for(const denied of [true,false]){
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    const response=await page.goto(new URL(denied?'pad-fixture?denied':'pad-fixture',origin).href)
    assert.equal(response.headers()['permissions-policy'],denied?'gamepad=()':undefined)
    const result=await page.evaluate(async denied=>{
      const [{readGamepads},{installGamepad,drivingPad},{installSplitControls,splitInput}]=await Promise.all(
        ['/src/browser-gamepads.js','/src/gamepad.js','/src/split-input.js'].map(x=>import(x)))
      const browserAllows=document.featurePolicy.allowsFeature('gamepad'),native=readGamepads()
      let standard
      if(!denied){
        standard={index:1,id:'Wireless Controller',connected:true,mapping:'standard',
          axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
        window.testPads=[null,standard]
        Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.testPads})
      }
      const saved={split:{pads:[0,1]}},games=[{player:{}},{player:{}}]
      const keys=installSplitControls(saved,()=>{})
      document.querySelector('[aria-controls=splitControls]').click()
      const input=splitInput(saved,keys,()=>{})
      const calls=[]
      const at=()=>performance.now()
      const frame=installGamepad({saved,save(){},connected:x=>calls.push(x),action(){},rev(){},
        garage:()=>false,driving:()=>true,ride:()=>games[0]})
      frame(at())
      const active=drivingPad()?.index??null
      input.key({type:'keydown',code:'KeyW'})
      input.key({type:'keydown',code:'ArrowUp'})
      if(standard)Object.assign(standard.buttons[0],{pressed:true,value:1})
      const before=input.poll(at(),games,'drive').map(s=>s.throttle)
      if(!denied)window.testPads[1]=null
      frame(at())
      const after=input.poll(at(),games,'drive').map(s=>s.throttle)
      return {browserAllows,native:native===null?null:typeof native,active,before,after,preferences:saved.split.pads,calls}
    },denied)
    if(denied)assert.deepEqual(result,{browserAllows:false,native:null,active:null,before:[1,1],after:[1,1],preferences:[0,1],calls:[]})
    else assert.deepEqual(result,{browserAllows:true,native:'object',active:1,before:[0,1],after:[0,0],preferences:[0,1],calls:[true,false]})
    assert.deepEqual(errors,[])
    console.log(denied?'Genuine Chromium policy denial:':'Native policy allowed, mocked device hot-plug:',result)
    await page.close()
  }
}finally{await browser.close();await server.close()}
