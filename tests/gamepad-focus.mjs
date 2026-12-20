// node tests/gamepad-focus.mjs
// Exercise the real polling, browser focus and dialog close; controller
// snapshots are simulated locally (no physical device required).
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
server.middlewares.use('/__gamepad_focus',(_req,res)=>{
  res.setHeader('content-type','text/html')
  res.end('<!doctype html><div id="padControls"></div><dialog><button id="resume">Resume</button></dialog>')
})
let browser
try{
  await server.listen()
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'__gamepad_focus')
  const result=await page.evaluate(async ()=>{
    const {installGamepad,drivingPad}=await import('/src/gamepad.js')
    const controller={id:'Wireless Controller',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[controller]})
    const pause=document.querySelector('dialog'),resume=document.querySelector('#resume')
    let accepted=0
    resume.onclick=()=>{accepted++;pause.close()}
    const frame=installGamepad({saved:{},save(){},connected(){},action(){},rev(){},garage:()=>false,
      driving:()=>!pause.open,ride:()=>({player:{}})})
    const poll=()=>{
      frame(performance.now())
      const pad=drivingPad()
      return {present:!!pad,nitro:Number(!!pad?.buttons[0]?.pressed),throttle:pad?.buttons[7]?.value||0}
    }
    const a=down=>Object.assign(controller.buttons[0],{pressed:down,value:Number(down)})
    pause.showModal()
    resume.focus()
    poll()
    a(true)
    const clicked=poll(),held=[poll(),poll()]
    a(false)
    const released=poll()
    a(true)
    const fresh=poll()
    return {accepted,open:pause.open,clicked,held,released,fresh}
  })
  console.log(JSON.stringify(result))
  assert.equal(result.accepted,1)
  assert.equal(result.open,false)
  assert.deepEqual(result.clicked,{present:false,nitro:0,throttle:0},'the button that closed the menu must not leak as raw nitro')
  assert.deepEqual(result.held,[{present:true,nitro:0,throttle:0},{present:true,nitro:0,throttle:0}],
    'the same held press must not become throttle on a later driving frame')
  assert.deepEqual(result.released,{present:true,nitro:0,throttle:0})
  assert.deepEqual(result.fresh,{present:true,nitro:0,throttle:1},'a deliberate new press still accelerates')
}finally{
  await browser?.close()
  await server.close()
}
