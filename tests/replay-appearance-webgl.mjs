// The same shipping car mesh/material before recording and after evicting
// its print from the shared cache. No room, radio, game input or external URL.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {realpath} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=await realpath(root+'node_modules')
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false,fs:{allow:[root,modules]}}})
server.middlewares.use('/film-look-fixture',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><title>Film appearance</title>')})
let browser
try{
  await server.listen()
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--no-sandbox']})
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'film-look-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{makeCar},{prints},{ReplayTape},{replayInk}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/cars.js'),import('/src/vinyl-book.js'),import('/src/replay/tape.js'),import('/src/replay/print.js')])
    const W=384,H=256,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    renderer.setSize(W,H)
    const gl=renderer.getContext(),scene=new T.Scene(),camera=new T.PerspectiveCamera(35,W/H,.1,80)
    scene.background=new T.Color(0x16121f)
    camera.position.set(6,3,-4);camera.lookAt(0,.5,0)
    const car=makeCar(0xff0000,'hero',0,{},true);scene.add(car)
    const src={variant:0,nick:'P2',paint:0,rim:0,coat:0x830c61,plate:'NOVA',stripe:false,kit:0x2000,ink:'0abcdef012345678'}
    const wire='2'+btoa('\xff\xac\x5f'.repeat(64)),tape=new ReplayTape()
    const game={time:0,bots:[],traffic:[],ramps:[],player:{variant:0},match:{remote:{nitro:.75},friend:src}}
    const tick=()=>{for(let n=0;n<6;n++)tape.tick(game,{})}
    const draw=(friend,ink)=>{
      car.userData.customize(friend.coat,friend.stripe,0xffffff,friend.plate,friend.kit,ink)
      renderer.render(scene,camera)
      const out=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out)
      return out
    }
    const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
    tick()
    prints.put(src.ink,wire)
    const live=draw(src,src.ink)
    tick()
    const bare=draw(src,null)
    for(let i=0;i<8;i++)prints.put(i.toString(16).padStart(16,'0'),wire)
    const old=tape.read(0).match.friend,noArt=draw(old,replayInk(old))
    const after=tape.read(.05).match.friend,watch=draw(after,replayInk(after))
    const again=tape.read(.05,true).match.friend,paused=draw(again,replayInk(again))
    const out={visibleStickerPixels:diff(live,bare),liveVsEvictedReplay:diff(live,watch),beforeReceiptVsBare:diff(bare,noArt),pausedVsCaptured:diff(live,paused),cacheHasSource:prints.records.has(src.ink),glError:gl.getError()}
    car.userData.release();renderer.dispose();tape.clear()
    return out
  })
  console.log(result)
  assert.ok(result.visibleStickerPixels>500)
  assert.equal(result.liveVsEvictedReplay,0)
  assert.equal(result.beforeReceiptVsBare,0)
  assert.equal(result.pausedVsCaptured,0)
  assert.equal(result.cacheHasSource,false)
  assert.equal(result.glError,0)
}finally{await browser?.close();await server.close()}
