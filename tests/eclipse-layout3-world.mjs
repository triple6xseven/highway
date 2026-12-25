// Real input-only layout3 route and rendering. Capture actual world poses
// after driving the normal physics; no audio, external network or saves.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url))
const output=resolve(process.argv.find(s=>s.startsWith('--photos='))?.slice(9)||await mkdtemp(join(tmpdir(),'eclipse-layout3-photos-')))
const cache=await mkdtemp(join(tmpdir(),'eclipse-layout3-vite-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/eclipse-layout3-proof',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="canvas"></canvas><div id="dash"></div>')
})
let browser
try{
  await mkdir(output,{recursive:true})
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  for(const [layout,viewport] of [['landscape',{width:896,height:414}],['portrait',{width:414,height:896}]]){
    const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max']
    const ctx=await browser.newContext({...phone,viewport,screen:viewport,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[]
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    try{
      const page=await ctx.newPage()
      page.on('pageerror',e=>errors.push(String(e)))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await page.goto(origin+'/eclipse-layout3-proof')
      const result=await page.evaluate(async()=>{
        const [{makeWorld},{Drift},{selectPass},{normalizeGraphics},{setWeather},{startPass,activatePass,passCommand,stepPass,encodePass,verifyPass},{eclipseForks,eclipseBranchCenter}]=await Promise.all([
          import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js'),import('/src/conditions.js'),import('/src/touge-run.js'),import('/src/course-design/eclipse-cathedral-contract.js')])
        const graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
        const world=await makeWorld(document.querySelector('#canvas'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},graphics,'high')
        const gl=world.renderer.getContext(),shots=[],runs=[]
        world.customize(2,0xdfa751,false,0xffffff)
        const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=t=>{t=clamp(t,0,1);return t*t*t*(10+t*(-15+6*t))}
        function target(s,a,b){
          const merge=eclipseForks[0][4]+15,split=eclipseForks[1][1]-45
          return eclipseBranchCenter(s,(a+(b-a)*ease((s-merge)/(split-merge)))*ease(s/(eclipseForks[0][1]-40)))
        }
        function drive(g,a,b){
          const p=g.player,d=p.dynamics,t=s=>target(s,a,b),k=g.course.curvature(p.s+5),factor=Math.max(.5,1-k*p.x),along=p.v/factor
          const x=t(p.s),dx=(t(p.s+.25)-t(p.s-.25))/.5,dd=(t(p.s+.25)-2*x+t(p.s-.25))/.0625
          const turn=k*p.v*p.v/factor+dd*along*along-1.10*(p.x-x)-3.4*(p.vx-dx*along)
          const angle=turn*g.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2))
          return {steer:clamp((angle+(p.slip+.13*d.yawRate)*.65)/(g.setup.lock*scale),-1,1),throttle:clamp(.13+.5*(24-p.v),0,1),brake:clamp(.3*(p.v-24-.25),0,.5)}
        }
        async function render(g,label){
          const p=g.player
          for(let i=0;i<7;i++){
            await new Promise(r=>requestAnimationFrame(r))
            world.draw(g,false,'chase',.1,0,false,false,false,false)
          }
          const stats=world.report(),[w,h]=stats.resolution,bytes=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          let low=255,high=0
          for(let i=0;i<bytes.length;i+=16){const n=(bytes[i]+bytes[i+1]+bytes[i+2])/3;low=Math.min(low,n);high=Math.max(high,n)}
          if(high-low<28||gl.getError()!==0||gl.isContextLost())throw Error('Missing world frame '+label)
          const c=document.createElement('canvas');c.width=w;c.height=h
          const ctx=c.getContext('2d'),img=ctx.createImageData(w,h)
          for(let y=0;y<h;y++)img.data.set(bytes.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
          ctx.putImageData(img,0,0)
          shots.push({label,s:p.s,x:p.x,w,h,draws:stats.draws,triangles:stats.triangles,textures:stats.textures,geometries:stats.geometries,png:c.toDataURL('image/png').split(',')[1]})
        }
        for(const [a,b] of [[-1,1],[0,0],[1,-1]]){
          selectPass(15);const g=new Drift(668,2)
          if(!startPass(g,'attack',1,{index:15})||g.course.layout!==3)throw Error('Wrong layout')
          activatePass(g,{throttle:.6});setWeather(g,'clear')
          const label=a<0?'gothic':a>0?'astral':'neon'
          const stations=[[120,'entrance'],[525,'first'],[670,'first-deep'],[1140,'plaza'],[1675,'second'],[1825,'second-deep'],[2300,'finish']]
          let n=0,ticks=0,worst=0,visited=[0,0]
          for(;ticks<20000&&!g.pass.finished;ticks++){
            g.step(1/120,passCommand(g,drive(g,a,b)));stepPass(g)
            const p=g.player,road=g.course.corridorBounds(p.s,p.x)
            if(p.x<road.min||p.x>road.max)throw Error('Outside road')
            worst=Math.max(worst,Math.abs(p.x-target(p.s,a,b)))
            for(const [i,row] of eclipseForks.entries())if(p.s>row[2]+10&&p.s<row[3]-10){if(road.lane!==(i?b:a))throw Error('Wrong physical branch');visited[i]++}
            if(stations[n]&&p.s>=stations[n][0]){
              const [,phase]=stations[n++]
              if((a===0||phase==='first'||phase==='first-deep'||phase==='second'||phase==='second-deep'))await render(g,label+'-'+phase)
            }
          }
          if(!g.pass.finished||g.hits||g.warps||worst>5||!visited.every(x=>x>800))throw Error('Invalid branch drive '+JSON.stringify({a,b,ticks,worst,visited,hits:g.hits}))
          const film=encodePass(g,{paint:0,rim:0})
          if(!verifyPass(film,1,15)||verifyPass(film,1,14))throw Error('Route film identity')
          runs.push({choice:[a,b],ticks,hits:g.hits,worst,visited,verified:true})
        }
        world.dispose()
        return {shots,runs}
      })
      assert.deepEqual(errors,[])
      for(const row of result.shots){
        const png=Buffer.from(row.png,'base64');delete row.png
        assert(png.length>15000&&row.draws>0&&row.triangles>1000&&row.textures>0)
        await writeFile(join(output,layout+'-'+row.label+'.png'),png)
      }
      console.log(JSON.stringify({layout,...result}));await writeFile(join(output,layout+'.json'),JSON.stringify(result,null,2))
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
