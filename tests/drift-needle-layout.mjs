import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Component-level Chromium regression: baseline absolute positioning vs
// production transform, with the authored HUD markup and styles. No WebGL,
// user log, mobile FPS or device claim.
const root=fileURLToPath(new URL('../',import.meta.url))
const normal=readFileSync(root+'index.html','utf8').match(/<div id="angleMeter" hidden>.*?<\/div>/)?.[0]
const split=readFileSync(root+'src/split-view.js','utf8').match(/<div class="seatAngle" hidden>.*?<\/div>/)?.[0]
assert(normal&&split)
const markup=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
  ${['style','desktop','split','touge','pass-boards','academy'].map(style=>`<link rel="stylesheet" href="/src/${style}.css">`).join('')}
  <div id="hud" style="--t:20px;--l:0px;--inset:12px"></div>
  <div id="duo"><div class="duoSide" style="--inset:12px"></div></div>`
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'needle-fixture'?r.fulfill({contentType:'text/html',body:markup}):r.continue())
  const observed=[],shiftsByMode=[]
  const session=await page.context().newCDPSession(page)
  await session.send('Performance.enable')
  const read=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]))
  const cases=[
    {width:896,height:414,className:'city'}, {width:414,height:896,className:'city'},
    {width:1280,height:720,className:'city',desktop:true}, {width:896,height:414,className:'practice'},
    {width:896,height:414,className:'city',split:true}
  ]
  for(const [i,mode] of cases.entries()){
    await page.setViewportSize({width:mode.width,height:mode.height})
    await page.goto(url+'needle-fixture')
    await page.evaluate(async({normal,split,mode})=>{
      const {driftGauge}=await import('/src/drift-gauge.js')
      const hud=document.getElementById('hud'),seat=document.querySelector('.duoSide')
      document.documentElement.classList.toggle('desktop',!!mode.desktop)
      hud.className=mode.className
      const host=mode.split?seat:hud
      const make=()=>{host.innerHTML=mode.split?split:normal;return host.firstElementChild}
      const game={city:true,time:0,player:{slip:0}}
      function init(fast){
        const gauge=make(),label=gauge.firstElementChild,rail=gauge.querySelector('i'),mover=gauge.querySelector('.slipMotion')
        const needle=mover.firstElementChild
        if(fast){
          const paint=driftGauge(gauge,{hideCityDrift:false})
          return {needle,rail,label,draw(slip){game.player.slip=slip;paint(game,false)}}
        }
        mover.replaceWith(needle)
        gauge.hidden=false
        let prior,last
        return {needle,rail,label,draw(slip){
          const degrees=Math.round(Math.abs(slip)*180/Math.PI)
          if(degrees!==last){label.textContent=degrees+'°';last=degrees}
          const x=Math.round(Math.max(-48,Math.min(48,64*slip))*4)*.25
          if(x!==prior){needle.style.left=(50+x)+'%';prior=x}
        }}
      }
      window.angleFixture={init}
    },{normal,split,mode})
    const parity=await page.evaluate(()=>{
      const result=[]
      for(const fast of [false,true]){
        const {needle,rail,label,draw}=angleFixture.init(fast)
        const positions=[]
        for(const slip of [-1.34,-.67,-.38,-.16,0,.13,.38,.72,1.34]){
          draw(slip)
          const n=needle.getBoundingClientRect(),r=rail.getBoundingClientRect()
          const style=getComputedStyle(needle)
          positions.push({x:n.left-r.left,y:n.top-r.top,w:style.width,h:style.height,rail:r.width,
            degrees:label.textContent,fill:style.backgroundColor,radius:style.borderRadius,shadow:style.boxShadow})
        }
        result.push(positions)
      }
      return result
    })
    const shifts=parity[0].map((p,j)=>Math.abs(p.x-parity[1][j].x))
    const maxShift=Math.max(...shifts)
    shiftsByMode.push(maxShift)
    assert(maxShift<=.015725,`${mode.className}: ${maxShift}px shift`)
    parity[0].forEach(({x,...same},j)=>{const {x:unused,...other}=parity[1][j];assert.deepEqual(same,other)})
    if(i!==0&&i!==4)continue
    for(const fast of [false,true,true,false]){
      await page.evaluate(async fast=>{
        const fixture=angleFixture.init(fast)
        fixture.draw(27*Math.PI/180)
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        window.angleFixture.live=fixture
      },fast)
      const start=await read()
      const labels=await page.evaluate(async()=>{
        const {draw,label}=angleFixture.live
        await new Promise(resolve=>{
          let n=0
          const frame=()=>{
            // Measure moving needles while this displayed degree stays fixed.
            if(n===60){requestAnimationFrame(()=>requestAnimationFrame(resolve));return}
            draw(27*Math.PI/180+(n++%2?.0083:-.0083))
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        })
        return label.textContent
      })
      const end=await read()
      assert.equal(labels,'27°')
      observed.push({mode:mode.split?'split':'city',fast,layout:end.LayoutCount-start.LayoutCount,
        layoutsMs:+((end.LayoutDuration-start.LayoutDuration)*1000).toFixed(3)})
    }
  }
  console.log(JSON.stringify({cases:cases.length,matchingPoses:45,maxShift:Math.max(...shiftsByMode),observed,errors}))
  assert.deepEqual(errors,[])
  for(const mode of ['city','split']){
    const active=observed.filter(c=>c.mode===mode&&c.fast),before=observed.filter(c=>c.mode===mode&&!c.fast)
    assert(Math.max(...active.map(c=>c.layout))+50<Math.min(...before.map(c=>c.layout)),`${mode}: ${JSON.stringify(observed)}`)
  }
}finally{
  await browser?.close()
  await server.close()
}
