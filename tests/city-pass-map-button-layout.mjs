// Component-level check using the production button, stylesheet and font.
// The real touch-layout ResizeObserver watches this button: a width change
// schedules a full HUD placement pass even when no controls have moved.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const button=readFileSync(root+'index.html','utf8').match(/<button id="cityStop".*?<\/button>/)?.[0]
assert(button)
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+
  ['style','city/city','city/map'].map(s=>'<link rel="stylesheet" href="/src/'+s+'.css">').join('')+
  '<div id="hud" data-control="thumb" class="city passDash">'+button+'</div>'
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const page=await browser.newPage(phone),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'map-button-fixture'?r.fulfill({contentType:'text/html',body:html}):r.continue())
  for(const [width,height] of [[896,414],[414,896],[667,375]]){
    await page.setViewportSize({width,height})
    await page.goto(url+'map-button-fixture')
    const result=await page.evaluate(async()=>{
      const tab=document.getElementById('cityStop'),count=document.getElementById('relicCount')
      tab.hidden=false
      tab.firstElementChild.textContent='↓ Violet Fang'
      const write=n=>count.textContent=n+' m to city'
      write(1800)
      await document.fonts.ready
      const loaded=[...document.fonts].some(f=>f.family.includes('Space Grotesk')&&f.weight==='700'&&f.status==='loaded')
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const results=[]
      for(const old of [true,false]){
        count.style.fontVariantNumeric=old?'normal':''
        write(1800)
        let deliveries=0
        const observer=new ResizeObserver(()=>deliveries++)
        observer.observe(tab)
        await frame();await frame()
        deliveries=0
        try{
          for(let d=1799;d>=1770;d--){
            write(d);await frame()
          }
          await frame()
          assertText()
          const {x,y,width,height}=tab.getBoundingClientRect()
          const hit=tab.contains(document.elementFromPoint(x+width/2,y+height/2))
          const digitWidths=[]
          for(const d of [1000,999,100,99,10,9]){
            write(d)
            const label=tab.lastElementChild
            digitWidths.push({width:tab.getBoundingClientRect().width,clipped:label.scrollWidth>label.clientWidth+1})
            if(count.textContent!==d+' m to city')throw Error('Stale distance')
          }
          results.push({deliveries,x,y,width,height,hit,digitWidths})
        }finally{observer.disconnect()}
      }
      function assertText(){
        if(tab.firstElementChild.textContent!=='↓ Violet Fang'||count.textContent!=='1770 m to city'||
          tab.title!=='City map (M)')throw Error('Distance, route, or map title changed')
      }
      return {loaded,results}
    })
    const [old,now]=result.results
    console.log(JSON.stringify({width,height,old,now}))
    assert(result.loaded,'Game font must be ready')
    assert(now.hit&&old.hit,'The route button must remain tappable')
    assert.equal(now.deliveries,0,'Changing equal-length distances should not resize the HUD control')
    if(width===896)assert(old.deliveries>3,'Fixture must reproduce repeated old landscape resize notifications')
    assert.equal(now.height,old.height)
    for(let i=0;i<now.digitWidths.length;i++){
      assert(!now.digitWidths[i].clipped||old.digitWidths[i].clipped,'New clipping on a distance boundary')
      if(i)assert(now.digitWidths[i].width<=now.digitWidths[i-1].width,'A shorter distance widened the button')
    }
    assert(now.x>=0&&now.x+now.width<=width&&now.y>=0&&now.y+now.height<=height,'Map button outside viewport')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
