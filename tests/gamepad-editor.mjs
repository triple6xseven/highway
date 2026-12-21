// Real browser DOM and shipped gamepad sampler, with local controller
// snapshots. CHROMIUM_EXECUTABLE can select an installed Chromium.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=process.argv.find((arg,i)=>i>1&&!arg.startsWith('--'))??fileURLToPath(new URL('../',import.meta.url))
const eager=process.argv.includes('--expect-eager')
const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
server.middlewares.use('/__gamepad_editor',(_req,res)=>{
  res.setHeader('content-type','text/html')
  res.end('<!doctype html><button id="gamepad">Gamepad</button><div id="padControls" hidden></div>')
})

let browser
try{
  await server.listen()
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(String(error)))
  await page.goto(server.resolvedUrls.local[0]+'__gamepad_editor')
  const initial=await page.evaluate(async ()=>{
    const [{installGamepad,drivingPad},{padDefaults,rawLayout}]=await Promise.all([
      import('/src/gamepad.js'),import('/src/pad-controls.js')
    ])
    const key='gamepad-fixture-setup'
    const wanted={padVersion:2,padKeys:padDefaults.slice(),rawPad:rawLayout({}),padRumble:60,padDead:21}
    ;[wanted.padKeys[1],wanted.padKeys[3]]=[wanted.padKeys[3],wanted.padKeys[1]]
    wanted.rawPad[14]=22
    localStorage.setItem(key,JSON.stringify(wanted))
    const saved=JSON.parse(localStorage.getItem(key))
    const host=document.getElementById('padControls')
    document.getElementById('gamepad').onclick=()=>{host.hidden=!host.hidden}
    let device,mode='drive',rev
    const actions=[],connections=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>device?[device]:[]})
    const frame=installGamepad({saved,save:()=>localStorage.setItem(key,JSON.stringify(saved)),
      driving:()=>mode==='drive',garage:()=>mode==='garage',ride:()=>({player:{}}),changeCar(){},
      connected:value=>connections.push(value),action:index=>actions.push(index),
      rev:(active,label)=>{rev={active,label}}})
    const poll=()=>frame(performance.now())
    const plug=(id,mapping='standard')=>{
      device=id?{id,mapping,connected:true,index:0,axes:[0,0,0,0],
        buttons:Array.from({length:32},()=>({pressed:false,value:0}))}:null
      poll()
    }
    const hit=i=>{
      device.buttons[i]={pressed:true,value:1}
      poll()
      const current=drivingPad()?.buttons[3]?.pressed
      device.buttons[i]={pressed:false,value:0}
      poll()
      return current===true
    }
    const count=()=>host.querySelectorAll('option').length
    window.fixture={plug,hit,poll,setMode:value=>{mode=value},actions,connections,count,
      read:()=>JSON.parse(localStorage.getItem(key)),defaults:{keys:padDefaults,raw:rawLayout({})},
      rev:()=>rev}
    const startup=count()
    plug('Generic USB','')
    const remap=hit(22)
    const beforeOpen=count()
    const action=actions.at(-1)
    plug(null)
    plug('Nintendo Switch Pro')
    mode='garage'
    hit(2)
    return {startup,beforeOpen,remap,action,connections,garageLabel:rev.label,
      rumble:saved.padRumble,dead:saved.padDead}
  })
  assert.deepEqual(initial,{startup:eager?1008:0,beforeOpen:eager?1008:0,remap:true,action:3,
    connections:[true,false,true],garageLabel:'Y',rumble:60,dead:21})
  await page.locator('#gamepad').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.fixture.count()===1008)
  assert.equal(await page.evaluate(()=>document.activeElement.id),'gamepad')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.parentElement.id),'padFeel')

  const panel=page.locator('#padSetup')
  const camera=panel.locator(':scope > label').filter({hasText:'Camera'}).locator('select')
  const raw=panel.locator('details')
  await camera.focus()
  assert.equal(await camera.evaluate(e=>e.options[2].text),'Y')
  assert.equal(await camera.evaluate(e=>e.selectedIndex),14)
  assert.equal(await raw.evaluate(e=>e.hidden),true)
  await page.evaluate(()=>window.fixture.plug('Generic USB',''))
  assert.equal(await camera.evaluate(e=>e===document.activeElement),true)
  assert.equal(await camera.evaluate(e=>e.options[2].text),'X')
  assert.equal(await raw.evaluate(e=>e.hidden),false)

  await camera.selectOption({index:6})
  await raw.locator('summary').click()
  await raw.locator('select').nth(6).selectOption('25')
  assert.equal(await page.evaluate(()=>window.fixture.read().padKeys[3]),6)
  assert.equal(await page.evaluate(()=>window.fixture.read().padKeys[6]),14)
  assert.equal(await page.evaluate(()=>window.fixture.read().rawPad[6]),25)
  await page.evaluate(()=>{
    window.firstPadEditor=document.getElementById('padSetup')
    window.fixture.setMode('drive')
  })
  await page.locator('#gamepad').click()
  assert.equal(await page.evaluate(()=>window.fixture.hit(25)),true)
  await page.locator('#gamepad').click()
  assert.equal(await panel.evaluate(e=>e===window.firstPadEditor),true)
  assert.equal(await page.evaluate(()=>window.fixture.count()),1008)
  await panel.getByRole('button',{name:'Reset bindings'}).click()
  const reset=await page.evaluate(()=>({saved:window.fixture.read(),defaults:window.fixture.defaults}))
  assert.deepEqual(reset.saved.padKeys,reset.defaults.keys)
  assert.deepEqual(reset.saved.rawPad,reset.defaults.raw)
  assert.equal(reset.saved.padVersion,2)
  assert.equal(await camera.evaluate(e=>e.selectedIndex),7)
  assert.equal(await raw.locator('select').nth(6).inputValue(),'6')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({...initial,firstOpenOptions:1008,focusPreserved:true,reset:'logical and raw'}))
}finally{
  await browser?.close()
  await server.close()
}
