// node tests/cockpit-hud.mjs — real SVG/CSS/input labels without WebGL or a physical controller.
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=process.cwd(),index=await readFile(resolve(root,'index.html'),'utf8')
const fixture=index.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')+`
<script type="module">
import {desktop} from '/src/desktop.js'
import {keyboardPrompts,gamepadPrompts} from '/src/cockpit-prompts.js'
import {createKeymap} from '/src/keyboard.js'
import {padBindings,controllerLabels} from '/src/pad-controls.js'
import '/src/style.css'
import '/src/city/sprint.css'
import '/src/split.css'
const h=document.querySelector('#hud')
h.hidden=false
document.querySelector('#menu').hidden=true
for(const id of ['recoverCity','rear','driveRewind'])document.getElementById(id).hidden=false
const d=desktop(h)
keyboardPrompts(createKeymap({KeyQ:'Digit4'}))
gamepadPrompts(padBindings(),controllerLabels({id:'Xbox'}))
window.cap=(tank,classic=false)=>d({player:{tank,v:15,rpm:2200,gear:2,handbrake:tank},handling:!classic},classic,false,false,'#db88ff',false)
window.controller=on=>{document.documentElement.classList.toggle('gamepad',on);d.gamepad(on)}
cap(1)
</script>`
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'cockpit-test',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/cockpit-test')return next()
    res.setHeader('content-type','text/html');res.end(fixture)
  })}}]})
let browser
try{
  await server.listen()
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(new URL('/cockpit-test',server.resolvedUrls.local[0]).href)
  await page.waitForFunction(()=>window.cap&&document.querySelector('#pcBoost')?.textContent==='NITRO 100')
  const after=id=>page.locator(id).evaluate(n=>getComputedStyle(n,'::after').content)
  assert.equal(await after('#driveRewind'),'"4"')
  assert.equal(await page.locator('#pause').getAttribute('aria-label'),'Pause')
  const rect=await page.locator('#recoverCity').boundingBox()
  assert.ok(rect.width>rect.height&&rect.height>=24&&rect.height<=36)
  const shots=process.env.COCKPIT_SHOTS
  if(shots)await mkdir(shots,{recursive:true})
  for(const [tank,percent] of [[0,0],[.5,50],[1,100]]){
    await page.evaluate(t=>cap(t),tank)
    assert.equal(await page.locator('#boostArc').getAttribute('stroke-dasharray'),percent+' 100')
    assert.equal(await page.locator('#pcBoost').textContent(),'NITRO '+percent)
    if(shots)await page.locator('#relic').screenshot({path:resolve(shots,'nitro-'+percent+'.png')})
  }
  const idleRewind=await page.locator('#driveRewind').evaluate(n=>getComputedStyle(n).backgroundColor)
  await page.locator('#hud').evaluate(n=>n.classList.add('rewinding'))
  assert.notEqual(await page.locator('#driveRewind').evaluate(n=>getComputedStyle(n).backgroundColor),idleRewind)
  await page.locator('#hud').evaluate(n=>n.classList.remove('rewinding'))
  const normal=await page.locator('#boostArc').evaluate(n=>getComputedStyle(n).stroke)
  await page.locator('#hud').evaluate(n=>n.classList.add('burning'))
  const burn=await page.locator('#boostArc').evaluate(n=>getComputedStyle(n).stroke)
  assert.notEqual(normal,burn)
  await page.evaluate(()=>cap(.5,true))
  assert.equal(await page.locator('#pcBoost').textContent(),'E-BRAKE')
  await page.evaluate(()=>controller(true))
  assert.equal(await after('#driveRewind'),'"Y"')
  assert.equal(await after('#pause'),'"Menu"')
  await page.evaluate(()=>document.documentElement.classList.add('twoDrivers'))
  assert.equal(await page.locator('#driveRewind').isVisible(),false)
  assert.equal(await page.locator('#pause svg').isVisible(),true)
  await page.evaluate(()=>{document.documentElement.classList.remove('twoDrivers');controller(false);dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}))})
  assert.equal(await page.locator('#relic').isVisible(),false)
  assert.equal(await page.locator('#pause svg').isVisible(),true)
  assert.notEqual(await after('#pause'),'"Esc"')
  assert.deepEqual(errors,[])
  console.log('Compact keyboard rail, remapped rewind, controller, split, touch, 0/50/100, firing and classic handbrake: OK')
}finally{await browser?.close();await server.close()}
