// Actual home -> Arcade -> home journey with a mobile-sized GL canvas.
// Run: CHROMIUM_EXECUTABLE=/path/to/chromium node tests/menu-portrait-live.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'

const root=fileURLToPath(new URL('../',import.meta.url))
// An optional pinned world.js source provides the release control, without
// changing the test's route, assets or any other code module.
const control=process.env.MENU_PORTRAIT_CONTROL
const code=control?await readFile(control,'utf8'):null
const server=await createServer({root,base:'/',
  plugins:code?[{name:'portrait-pinned-control',enforce:'pre',transform(_,id){
    if(id.replaceAll('\\','/').endsWith('/src/world.js'))return code
  }}]:[],
  server:{host:'127.0.0.1',port:0,open:false,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',socket=>socket.close())
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
        muted:true,handling:'classic',graphics:{adaptiveQuality:false,target:'30'}}))
      const gl=WebGL2RenderingContext.prototype,known=new WeakMap(),images=new WeakMap()
      let nextImage=0,nextTexture=0
      const events=window.portraitFixture=[]
      for(const method of ['texSubImage2D','texImage2D']){
        const original=gl[method]
        gl[method]=function(...args){
          const image=args.at(-1)
          if(image instanceof HTMLImageElement && new URL(image.currentSrc||image.src).pathname.endsWith('/zxc.webp')){
            const texture=this.getParameter(this.TEXTURE_BINDING_2D)
            if(!images.has(image))images.set(image,++nextImage)
            if(texture&&!known.has(texture)){
              const id=++nextTexture
              known.set(texture,id)
              events.push({type:'upload',id,image:images.get(image),size:[image.naturalWidth,image.naturalHeight]})
            }
          }
          return original.apply(this,args)
        }
      }
      for(const [method,type] of [['generateMipmap','mips'],['deleteTexture','delete']]){
        const original=gl[method]
        gl[method]=function(arg){
          const texture=type==='mips'?this.getParameter(this.TEXTURE_BINDING_2D):arg
          const id=known.get(texture)
          if(id)events.push({type,id})
          return original.call(this,arg)
        }
      }
    })
    const page=await context.newPage(),errors=[]
    page.on('pageerror',error=>errors.push(String(error)))
    page.on('console',message=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(message.text()))errors.push(message.text())})
    const phase=value=>page.waitForFunction(v=>window.highwayReport?.().phase===v,value)
    const snapshot=()=>page.evaluate(()=>({events:portraitFixture,phase:highwayReport().phase,draws:highwayReport().draws}))
    await page.goto(url)
    await phase('menu')
    await page.waitForFunction(()=>portraitFixture.some(e=>e.type==='mips'))
    const first=(await snapshot()).events[0]
    assert.deepEqual(first,{type:'upload',id:1,image:1,size:[576,1152]})
    await page.locator('#arcade').tap()
    await phase('drive')
    assert.equal((await snapshot()).events.filter(e=>e.type==='delete').length,0,'Keep the portrait on a quick transition')
    await page.waitForTimeout(5100)
    const drive=await snapshot()
    assert.equal(drive.phase,'drive')
    assert(drive.draws>0)
    assert.equal(drive.events.filter(e=>e.type==='delete').length,control?0:1,'Retire the unused GL upload once during a long ride')
    assert.equal(drive.events.filter(e=>e.type==='upload').length,1,'Never upload the menu portrait while driving')
    await page.locator('#pause').tap();await phase('pause')
    await page.locator('#home').tap();await phase('menu')
    if(!control)await page.waitForFunction(()=>portraitFixture.some(e=>e.type==='mips'&&e.id===2))
    const home=await snapshot()
    const uploads=home.events.filter(e=>e.type==='upload')
    assert.deepEqual(uploads,control?[first]:[first,{...first,id:2}],'Restore the identical decoded source and dimensions at Home')
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({control:!!control,menu:first,drive,home,errors}))
  }finally{await context.close()}
}finally{await browser?.close();await server.close()}
