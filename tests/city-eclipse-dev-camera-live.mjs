// Actual connected Cathedral rendering, with the old scalar corridor
// available as an isolated local browser ablation (--legacy-corridor).
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const legacy=process.argv.includes('--legacy-corridor')
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[]
  let rewritten=0
  await ctx.route('**/*',async r=>{
    const u=r.request().url()
    if(!u.startsWith(url))return r.abort()
    if(u===url+'corridor-camera')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}canvas{display:block;width:896px;height:414px}</style>'})
    if(legacy&&new URL(u).pathname==='/src/city/view.js'){
      const response=await r.fetch(),body=await response.text(),from='const branch=ridgeOf(p)?.branch'
      assert(body.includes(from),'the test must restore exactly the old scalar corridor')
      rewritten++
      return r.fulfill({response,body:body.replace(from,'const branch=null')})
    }
    return r.continue()
  })
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'corridor-camera')
  const result=await page.evaluate(async()=>{
    const [{makeWorld},{City},{climbByIndex,crest},{ridgePoint,roadFloor},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/graphics.js')])
    const canvas=document.createElement('canvas'),dash=document.createElement('canvas');document.body.append(canvas,dash)
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:60,shadows:'off',reflections:'simple',pc:true,
      experimental:{ssao:false,volumetricSmoke:false,motionBlur:false,fog:false,directLighting:false,headlightSurfaces:true,dynamicReflections:false}})
    const world=await makeWorld(canvas,dash,null,{ios:true,android:false,tier:'compact'},gfx,'ultra')
    try{
      const limit=Date.now()+100000
      let state
      while((state=world.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>limit)throw Error('City preparation '+state);await new Promise(r=>setTimeout(r,15))}
      const city=new City(1,1,'sport'),gate=climbByIndex(15),branch=gate.branch
      if(!branch)throw Error('Native Cathedral missing')
      const r=world.renderer,gl=r.getContext()
      let actual
      const render=r.render.bind(r)
      r.render=(scene,camera)=>{if(camera.isPerspectiveCamera&&camera.near===.23)actual=camera.clone();return render(scene,camera)}
      function frame(side,mount){
        if(!city.travel(gate.id,0,ridgePoint(gate,crest-500,side)))throw Error('Native Cathedral park failed')
        roadFloor(city.player,city.ground)
        city.player.v=30;city.player.slip=.25
        world.setDevCamera(mount)
        for(let i=0;i<5;i++)world.draw(city,false,'chase',1/60,0,false)
        const report=world.report(),p=city.player
        if(!actual)throw Error('No actual camera submitted')
        actual.updateMatrixWorld()
        const fake={ridge:p.ridge},contact={},row={},point=actual.position.clone()
        const margin=(x,z)=>{Object.assign(fake,{x,z,climb:p.climb});roadFloor(fake,contact)
          branch.motionBounds(p.climb,city.ground.side,fake.climb,row);return Math.min(contact.side-row.min,row.max-contact.side)}
        const {x,z}=actual.position,dx=x-p.x,dz=z-p.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25))
        let segment=Infinity,near=Infinity
        for(let i=1;i<=steps;i++)segment=Math.min(segment,margin(p.x+dx*i/steps,p.z+dz*i/steps))
        for(const a of [-1,0,1])for(const b of [-1,0,1]){point.set(a,b,-1).unproject(actual);near=Math.min(near,margin(point.x,point.z))}
        return {active:report.devCamera.active,eye:margin(x,z),segment,near,draws:report.draws,position:actual.position.toArray()}
      }
      const danger=frame(8.75,'quarter-panel'),stock=frame(8.75,'off'),safe=frame(0,'quarter-panel')
      return {danger,stock,safe,glError:gl.getError()}
    }finally{world.dispose();canvas.remove();dash.remove()}
  })
  console.log(JSON.stringify({legacy,rewritten,...result}))
  assert.deepEqual(errors,[])
  assert.equal(result.glError,0)
  assert(result.danger.draws>0&&result.safe.draws>0)
  assert(result.safe.active&&result.safe.segment>5&&result.safe.near>5)
  if(legacy){assert.equal(rewritten,1);assert(result.danger.active&&result.danger.eye<-2&&result.danger.near<-2)}
  else{
    assert(!result.danger.active)
    const shift=Math.hypot(...result.danger.position.map((n,i)=>n-result.stock.position[i]))
    assert(shift<.005,'veto renders the same stock eye within fractional-frame smoothing tolerance')
    assert(result.danger.eye>=0&&result.danger.segment>=0)
  }
}finally{await browser?.close();await server.close()}
