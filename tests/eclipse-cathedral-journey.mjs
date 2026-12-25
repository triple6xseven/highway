// Local, isolated Chromium. Does not launch radio, use user's saves, submit
// records, relocate a car, or step the world with synthetic pose/velocity.
// --root=/path/to/integrated-tree --out=/tmp/eclipse-proof
// --physics-only: all lanes/negative control without rendering. --final-review:
// unchanged physics, one centre-lane input run per orientation for final visuals.
// --lod-recheck: one landscape run, 3 fixed frames plus the same moving window.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,realpath,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
const root=resolve(args.root||fileURLToPath(new URL('../',import.meta.url)))
const source=()=>{try{return execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{return null}}
const out=resolve(args.out||await mkdtemp(join(tmpdir(),'cathedral-journey-'))),route=15
await mkdir(out,{recursive:true})
const modules=await realpath(join(root,'node_modules')),cache=await mkdtemp(join(tmpdir(),'cathedral-vite-cache-'))
const server=await createServer({root,cacheDir:cache,configFile:false,logLevel:'error',appType:'custom',server:{
  fs:{allow:[root,modules]},watch:null,hmr:false,host:'127.0.0.1',port:0}})
server.middlewares.use('/cathedral-lab',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas><div id="dash"></div>')})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const summary=[]
  for(const orientation of ((Object.hasOwn(args,'physics-only')||Object.hasOwn(args,'lod-recheck'))?['landscape']:['landscape','portrait'])){
    const sourceAtStart=source()
    const viewport=orientation==='portrait'?{width:375,height:667}:{width:667,height:375}
    const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max']
    const ctx=await browser.newContext({...phone,screen:viewport,viewport,deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    try{
      const p=await ctx.newPage()
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await p.goto(origin+'/cathedral-lab')
      const data=await p.evaluate(async({route,quality,control,physicsOnly,review,sideFrames,lod,orientation})=>{
        const [{makeWorld},{Drift},{selectPass,passes},{startPass,activatePass,passCommand,stepPass,encodePass,verifyPass,tougeKey},
          {normalizeGraphics},{stepSeconds},{setWeather},{SplitGame},{ReplayTape}]=await Promise.all([
          import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/touge-run.js'),
          import('/src/graphics.js'),import('/src/physics/version.js'),import('/src/conditions.js'),
          import('/src/split-game.js'),import('/src/replay/tape.js')])
        const index=control!==null?control:route,strict=control===null
        const options={adaptiveQuality:false,target:'60',resolution:100,effects:'auto'}
        const canvas=document.querySelector('canvas'),world=physicsOnly?null:await makeWorld(canvas,document.querySelector('#dash'),null,
          {ios:true,android:false,tier:'standard'},normalizeGraphics(options),quality)
        const gl=world?.renderer.getContext(),stats=[],runs=[],pixel=new Uint8Array(4)
        const complete=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        const ruler=(s,side)=>{
          const u=Math.max(0,Math.min(1,(s-160)/150)),v=Math.max(0,Math.min(1,(2130-s)/140))
          return side*10*u*u*(3-2*u)*v*v*(3-2*v)
        }
        const quant=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
        function input(race,side,override){
          const p=race.player,d=p.dynamics,target=override??ruler(p.s+5,side),speed=16
          const error=race.course.curvature(p.s+5)*p.v*p.v-.92*(p.x-target)-2.9*p.vx
          const steering=(error*race.setup.wheelbase/Math.max(100,p.v*p.v)+(p.slip+.13*d.yawRate)*.65)/
            (race.setup.lock*.86*(1-.91*p.v*p.v/(135+p.v*p.v)))
          return {steer:quant(steering,-1,1),throttle:quant(.13+.5*(speed-p.v)),brake:quant(.3*(p.v-speed-.25),0,.5),handbrake:0,nitro:false}
        }
        const sceneReady=()=>new Promise(r=>requestAnimationFrame(()=>r()))
        async function render(g,id){
          const draw=()=>world.draw(g,false,'chase',stepSeconds,0,false,false,false,false)
          for(let n=0;n<3;n++){draw();await sceneReady()}
          // Short distribution at a reproducible real driving pose; includes
          // CPU submission AND forced completion using a software GPU here.
          const durations=[]
          for(let n=0;n<5;n++){
            const start=performance.now();draw();complete();durations.push(performance.now()-start)
          }
          durations.sort((a,b)=>a-b)
          const report=world.report(),[w,h]=report.resolution,bytes=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          let low=255,high=0,mean=0
          for(let i=0;i<bytes.length;i+=16){const v=(bytes[i]+bytes[i+1]+bytes[i+2])/3;low=Math.min(low,v);high=Math.max(high,v);mean+=v}
          if(high-low<28||mean<=0||gl.getError()!==0||gl.isContextLost())throw Error('Missing/invalid scene: '+id)
          const png=canvas.toDataURL('image/png').split(',')[1]
          stats.push({id,s:g.player.s,x:g.player.x,width:w,height:h,draws:report.draws,triangles:report.triangles,
            geometries:report.geometries,textures:report.textures,shaders:report.shaders,submitAndReadbackMs:{n:5,min:durations[0],median:durations[2],max:durations[4]},
            heapBytes:performance.memory?.usedJSHeapSize??null,png})
        }
        const sides=sideFrames?[-1,1]:strict&&!review?[-1,0,1]:[0]
        for(const side of sides){
          selectPass(index)
          const race=new Drift(668,0),main=side===0
          if(!startPass(race,main?'attack':'practice',1,{index,preset:'sport'})||race.course.index!==index)throw Error('Route did not launch: '+index)
          race.quickStart=true;activatePass(race,{throttle:1});setWeather(race,'clear')
          if(strict&&passes[race.course.index]?.[0]!=='Eclipse Cathedral')throw Error('Wrong route: '+passes[race.course.index]?.[0])
          const stations=lod?[[30,'entrance'],[660,'first'],[1240,'middle']]:main?[[30,'entrance'],...(review?[[90,'approach'],[155,'emerging'],...(orientation==='landscape'?[[189,'raised'],[580,'second-approach'],[620,'second-emergence']]:[])]:[]),
            [660,'first'],[1240,'middle'],[1780,'last'],[2350,'finish']]:[[1240,side<0?'left':'right']]
          const p=race.player,checks=[],film=new ReplayTape(),moving=[]
          let samples=0,worst=0,entered=0,contacts=race.hits,warps=race.warps??0,ticks=0,steerSteps=0
          for(;ticks<30000&&!(main?race.pass.finished:p.s>=race.course.length);ticks++){
            const u=input(race,side);if(Math.abs(u.steer)>.02)steerSteps++
            race.step(stepSeconds,passCommand(race,u));stepPass(race);film.tick(race,u)
            if(!Number.isFinite(p.x+p.v+p.s))throw Error('Nonfinite pose')
            if(p.s>=535&&p.s<=1855){
              worst=Math.max(worst,Math.abs(p.x-10*side));samples++
              if(side<0?p.x< -5:side>0?p.x>5:Math.abs(p.x)<5)entered++
            }
            if(!physicsOnly&&main&&p.s>=940&&moving.length<28&&ticks%4===0){
              const start=performance.now()
              world.draw(race,false,'chase',4*stepSeconds,0,false,false,false,false)
              complete()
              const {draws,triangles,geometries,textures}=world.report()
              moving.push({s:p.s,ms:performance.now()-start,draws,triangles,geometries,textures})
              await sceneReady()
            }
            if(stations[checks.length]&&p.s>=stations[checks.length][0]){
              const [,label]=stations[checks.length];checks.push({label,s:p.s,x:p.x,v:p.v})
              if(!physicsOnly)await render(race,label)
              if(sideFrames)break
            }
          }
          const summary={side,ticks,steerSteps,crossedFinish:p.s>=race.course.length,eventFinished:race.pass.finished,metres:p.s,hits:race.hits-contacts,warps:(race.warps??0)-warps,samples,entered,worst,checks,
            replayIndex:film.read(film.duration)?.course?.index}
          if(!sideFrames&&!(main?race.pass.finished:summary.crossedFinish)||!samples||!steerSteps||race.hits!==contacts||summary.warps||entered!==samples||worst>2.8)throw Error('Input-only run failed: '+JSON.stringify(summary))
          if(main&&!physicsOnly){
            const measured=moving.slice(4),time=measured.map(x=>x.ms).sort((a,b)=>a-b)
            if(time.length!==24)throw Error('Missing moving-frame samples')
            const span=k=>[Math.min(...measured.map(x=>x[k])),Math.max(...measured.map(x=>x[k]))]
            summary.movingWindow={frames:time.length,station:span('s'),median:time[11],p95:time[22],max:time[23],draws:span('draws'),triangles:span('triangles'),geometries:span('geometries'),textures:span('textures')}
          }
          if(main){
            const pack=encodePass(race,{paint:0,rim:0})
            summary.ghostVerified=verifyPass(pack,1,index)
            summary.ghostForeign=verifyPass(pack,1,index===14?0:14)
            summary.keysSeparate=tougeKey('attack',1,index)!==tougeKey('attack',1,0)
          }
          runs.push(summary);film.clear()
        }
        let separator=null
        if(strict&&!review&&!sideFrames){
          // Counterexample: three offsets can also be driven on one painted
          // plane. Try crossing a solid divider; repeat on the merged deck.
          const g=new Drift(668,0)
          startPass(g,'practice',1,{index,preset:'sport'});activatePass(g,{throttle:1})
          const p=g.player;let wallX=-Infinity,openX=-Infinity,attempts=0,ticks=0
          for(;ticks<30000&&p.s<2350;ticks++){
            const barrier=p.s>670&&p.s<790,merged=p.s>2050
            const u=input(g,0,barrier||merged?10:0)
            g.step(stepSeconds,u);stepPass(g)
            if(barrier){wallX=Math.max(wallX,p.x);attempts++}
            if(merged)openX=Math.max(openX,p.x)
          }
          separator={ticks,hits:g.hits,warps:g.warps??0,wallX,openX,attempts,station:p.s}
          if(!attempts||wallX>=5||g.hits===0||openX<=8.5||p.s<2350)throw Error('Divider behaves like paint or persists after merge: '+JSON.stringify(separator))
        }
        const profiles=[{variant:0,nick:'P1',paint:0,rim:0},{variant:1,nick:'P2',paint:1,rim:0}]
        const pair=new SplitGame('downhill',index,profiles,{tunes:[],handling:'sport',weather:'clear'},668)
        if(strict&&!review&&!sideFrames)for(let frame=0;frame<9000&&pair.games.some(g=>g.player.s<740);frame++){
          const states=pair.games.map((g,seat)=>{
            const sign=seat?1:-1
            return input(g,sign,sign*Math.max(2.0,Math.abs(ruler(g.player.s+5,sign))))
          })
          if(!pair.advance(4*stepSeconds,states,frame*(4000/120)))throw Error('Split clock overflow')
        }
        const split=pair.games.map(g=>({index:g.course.index,side:g.course.direction,name:passes[g.course.index][0],variant:g.player.variant,
          peer:g.match.friend.nick,metres:g.player.s,x:g.player.x,remoteX:g.match.remote.x,hits:g.hits}))
        if(strict&&!review&&!sideFrames&&!(split[0].x< -7&&split[1].x>7&&split[0].remoteX===split[1].x&&split[1].remoteX===split[0].x&&split.every(g=>g.metres>=740&&!g.hits)))throw Error('Split seats: '+JSON.stringify(split))
        world?.dispose()
        return {stats,runs,split,separator}
      },{route,orientation,quality:args.quality||'high',physicsOnly:Object.hasOwn(args,'physics-only'),review:Object.hasOwn(args,'final-review')||Object.hasOwn(args,'lod-recheck'),lod:Object.hasOwn(args,'lod-recheck'),sideFrames:Object.hasOwn(args,'side-frames'),control:args.control===undefined?null:Number(args.control)})
      assert.deepEqual(errors,[])
      for(const row of data.stats){
        const raw=Buffer.from(row.png,'base64');delete row.png
        assert(raw.byteLength>15000&&row.draws>0&&row.triangles>1000&&row.geometries>0&&row.textures>0)
        row.sha256=createHash('sha256').update(raw).digest('hex')
        await writeFile(join(out,orientation+'-'+row.id+'.png'),raw)
      }
      const main=data.runs.find(r=>r.side===0)
      if(!Object.hasOwn(args,'side-frames')){
        assert.equal(main.ghostVerified,true);assert.equal(main.ghostForeign,false);assert.equal(main.keysSeparate,true)
      }
      assert(data.split.every(r=>r.index===(args.control===undefined?route:Number(args.control))))
      summary.push({orientation,quality:args.quality||'high',sourceAtStart,sourceAtEnd:source(),browser:browser.version(),...data});console.log(orientation, data.runs.map(r=>[r.side,r.ticks,+r.worst.toFixed(2)]),data.stats.length,'frames')
      await writeFile(join(out,'report.json'),JSON.stringify(summary,null,2))
    }finally{await ctx.close()}
  }
  console.log('PASS',out)
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
