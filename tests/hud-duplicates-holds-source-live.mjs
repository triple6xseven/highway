// Execute the actual main.js gesture owners with real trusted browser
// contacts, in a minimal DOM without needing City/Metal/software GL to launch.
// This is a source-level integration of ownership, not a gameplay test.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const main=readFileSync(resolve(root,'src/main.js'),'utf8')
function original(start,end){
  const a=main.indexOf(start),b=main.indexOf(end,a)
  assert(a>=0&&b>a,'canonical main gesture source seam: '+start)
  return main.slice(a,b)
}
const ride=original('function rideButton(id,start,release=()=>{}){','\nconst clearHorn=')
const rear=original("const rearButton=el('rear')",'\nfunction catchUp()')
const ownership=original('const rearTouches=new Map()','\nfunction setRear(')
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  cacheDir:resolve(root,'.local/hud-hold-contact-vite'),optimizeDeps:{noDiscovery:true},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:800,height:400},serviceWorkers:'block'})
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>{
    const url=r.request().url()
    if(url===origin+'/')return r.fulfill({contentType:'text/html',body:
      '<style>*{touch-action:none}body{margin:0}#hud{width:750px;height:370px}button{position:absolute;width:100px;height:55px}.placed{position:fixed;left:var(--control-x)!important;top:var(--control-y)!important}</style>'+
      '<main id="hud"><button id="driveHorn" style="left:0;top:0">Horn</button>'+
      '<button id="driveRewind" style="left:110px;top:0">Rewind</button><button id="rear" style="left:220px;top:0">Rear</button></main>'})
    return new URL(url).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await page.goto(origin+'/')
  await page.evaluate(async({ride,rear,ownership})=>{
    const {createHudCopies}=await import('/src/hud-control-instances.js')
    const hud=document.querySelector('#hud'),get=id=>document.getElementById(id)
    const aliases=createHudCopies(hud,get),retire=()=>{}
    window.all={'driveHorn--copy-1':[.12,.25],'driveRewind--copy-1':[.25,.25],'rear--copy-1':[.4,.25]}
    window.applyAliases=row=>{
      for(const b of aliases.sync(row,retire)){
        const [x,y]=row[b.id]
        b.style.setProperty('--control-x',Math.round(x*800)+'px')
        b.style.setProperty('--control-y',Math.round(y*400)+'px')
      }
    }
    window.state={horns:0,rewind:false,rewindStarts:0,lookBack:false}
    // Only the dependent application callbacks are controlled; the actual
    // event registration, capture/ownership, completion and cancel logic
    // below is taken verbatim from current production source.
    new Function('el','playing','touchLayout','mirrorKeys','race','state',`
      ${ride}
      rideButton('driveHorn',()=>state.horns++)
      rideButton('driveRewind',()=>{state.rewind=true;state.rewindStarts++},()=>state.rewind=false)
      ${ownership}
      function setRear(on){state.lookBack=race.lookBack=!!on}
      ${rear}
    `)(get,()=>true,{editing:false},new Set(),{lookBack:false},state)
    applyAliases(all)
  },{ride,rear,ownership})
  const session=await ctx.newCDPSession(page)
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const state=()=>page.evaluate(()=>({...window.state}))
  const point=async(id,pointer)=>{
    const b=await page.locator('#'+id).boundingBox()
    assert(b)
    return {id:pointer,x:b.x+b.width/2,y:b.y+b.height/2}
  }
  const horn=await point('driveHorn',1),hornCopy=await point('driveHorn--copy-1',2)
  await touch('touchStart',hornCopy)
  assert.equal((await state()).horns,1)
  await touch('touchStart',hornCopy,horn)
  assert.equal((await state()).horns,1,'horn OR contact group dispatches once')
  await touch('touchEnd',hornCopy)
  assert(await page.locator('#driveHorn').evaluate(b=>b.classList.contains('active')))
  await touch('touchEnd')
  assert(!(await page.locator('#driveHorn').evaluate(b=>b.classList.contains('active'))))
  const rewind=await point('driveRewind',3),rewindCopy=await point('driveRewind--copy-1',4)
  await touch('touchStart',rewindCopy,rewind)
  assert((await state()).rewind)
  assert.equal((await state()).rewindStarts,1)
  await touch('touchEnd',rewindCopy)
  assert((await state()).rewind)
  await touch('touchCancel')
  assert(!(await state()).rewind)
  await touch('touchStart',rewindCopy,rewind)
  await page.evaluate(()=>{const row={...all};delete row['driveRewind--copy-1'];applyAliases(row)})
  assert((await state()).rewind,'removed alias does not retire other rewind owner')
  await touch('touchEnd')
  assert(!(await state()).rewind)
  const rear1=await point('rear',5),rearCopy=await point('rear--copy-1',6)
  await touch('touchStart',rearCopy)
  assert((await state()).lookBack)
  await touch('touchStart',rearCopy,rear1)
  await touch('touchEnd',rearCopy)
  assert((await state()).lookBack)
  await touch('touchEnd')
  assert(!(await state()).lookBack,'second contact does not become a latch')
  await touch('touchStart',rearCopy)
  await touch('touchCancel')
  assert(!(await state()).lookBack)
  await touch('touchStart',rearCopy)
  await touch('touchEnd')
  assert((await state()).lookBack,'one genuine short rear view tap preserves toggle')
  await touch('touchStart',rearCopy)
  await touch('touchEnd')
  assert(!(await state()).lookBack)
  assert.deepEqual(errors,[])
  console.log('HUD_COPY_HOLDS_SOURCE_PASS actual main.js gesture authority; horn/rewind OR, remove/cancel, rear OR and single tap toggle')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
